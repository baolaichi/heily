// Engine & Luật chuẩn game dân gian Việt Nam: Ô Ăn Quan (12 ô)
// Bố cục index theo chiều kim đồng hồ quanh bàn:
//   0: Quan Trái (10 điểm)
//   1, 2, 3, 4, 5: 5 ô Dân hàng trên (sở hữu của 'girl')
//   6: Quan Phải (10 điểm)
//   7, 8, 9, 10, 11: 5 ô Dân hàng dưới (sở hữu của 'boy')

export const QUAN_VALUE = 10;

export function createInitialOAnQuanBoard() {
  return Array.from({ length: 12 }, (_, idx) => {
    if (idx === 0 || idx === 6) {
      return { quan: 1, dan: 0 };
    }
    return { quan: 0, dan: 5 };
  });
}

export function createDefaultOAnQuanState() {
  return {
    status: 'idle', // 'idle' | 'invited' | 'playing' | 'finished'
    matchId: '',
    host: '',
    hostName: '',
    guest: '',
    board: createInitialOAnQuanBoard(),
    turn: 'boy',
    scores: {
      boy: { quan: 0, dan: 0, debt: 0 },
      girl: { quan: 0, dan: 0, debt: 0 },
    },
    moveCount: 0,
    lastMove: null,
    winner: null, // 'boy' | 'girl' | 'draw' | null
    finalTotals: null,
    rewardGranted: false,
    invitedAt: 0,
    updatedAt: 0,
  };
}

export function getPlayerHomeIndices(role) {
  return role === 'girl' ? [1, 2, 3, 4, 5] : [7, 8, 9, 10, 11];
}

export function cloneBoard(board) {
  return (board || createInitialOAnQuanBoard()).map((c) => ({
    quan: Number(c?.quan || 0),
    dan: Number(c?.dan || 0),
  }));
}

export function getCellPointValue(cell) {
  if (!cell) return 0;
  return (Number(cell.quan || 0) * QUAN_VALUE) + Number(cell.dan || 0);
}

export function computePlayerTotalPoints(scoreObj) {
  if (!scoreObj) return 0;
  return (
    Number(scoreObj.quan || 0) * QUAN_VALUE +
    Number(scoreObj.dan || 0) -
    Number(scoreObj.debt || 0)
  );
}

export function isGameEndedOnBoard(board) {
  const b0Empty = Number(board[0]?.quan || 0) === 0 && Number(board[0]?.dan || 0) === 0;
  const b6Empty = Number(board[6]?.quan || 0) === 0 && Number(board[6]?.dan || 0) === 0;
  return b0Empty && b6Empty;
}

// Nếu đến lượt mà 5 ô nhà trống trơn -> tự động bỏ 5 quân (hoặc vay) để rải tiếp
export function ensureHomeHasStones(board, scores, role) {
  const nextBoard = cloneBoard(board);
  const nextScores = {
    boy: { quan: Number(scores?.boy?.quan || 0), dan: Number(scores?.boy?.dan || 0), debt: Number(scores?.boy?.debt || 0) },
    girl: { quan: Number(scores?.girl?.quan || 0), dan: Number(scores?.girl?.dan || 0), debt: Number(scores?.girl?.debt || 0) },
  };
  const home = getPlayerHomeIndices(role);
  const totalHome = home.reduce((acc, idx) => acc + nextBoard[idx].dan, 0);
  if (totalHome > 0 || isGameEndedOnBoard(nextBoard)) {
    return { board: nextBoard, scores: nextScores, refilled: false };
  }

  const s = nextScores[role];
  if (s.dan >= 5) {
    s.dan -= 5;
  } else {
    const needed = 5 - s.dan;
    s.dan = 0;
    s.debt += needed;
  }
  home.forEach((idx) => {
    nextBoard[idx].dan += 1;
  });

  return { board: nextBoard, scores: nextScores, refilled: true };
}

/**
 * Mô phỏng 1 nước đi Ô Ăn Quan hoàn chỉnh (bao gồm rải nối tiếp & ăn liên hoàn).
 * @param {Array} rawBoard Mảng 12 ô hiện tại
 * @param {Object} rawScores { boy: {quan, dan, debt}, girl: {quan, dan, debt} }
 * @param {'boy'|'girl'} role Người đi lượt này
 * @param {number} startIdx Chỉ số ô Dân được chọn (1..5 cho girl, 7..11 cho boy)
 * @param {1|-1} step Chiều rải (+1 = sang Trái trên màn hình, -1 = sang Phải trên màn hình)
 */
export function simulateOAnQuanMove(rawBoard, rawScores, role, startIdx, step) {
  const home = getPlayerHomeIndices(role);
  if (!home.includes(startIdx)) return { valid: false, reason: 'not_own_cell' };
  if (step !== 1 && step !== -1) return { valid: false, reason: 'invalid_step' };

  const board = cloneBoard(rawBoard);
  if (board[startIdx].dan <= 0) return { valid: false, reason: 'empty_cell' };

  const scores = {
    boy: { quan: Number(rawScores?.boy?.quan || 0), dan: Number(rawScores?.boy?.dan || 0), debt: Number(rawScores?.boy?.debt || 0) },
    girl: { quan: Number(rawScores?.girl?.quan || 0), dan: Number(rawScores?.girl?.dan || 0), debt: Number(rawScores?.girl?.debt || 0) },
  };

  const trace = [];
  let gainedQuan = 0;
  let gainedDan = 0;

  let cur = startIdx;
  let hand = board[cur].dan;
  board[cur].dan = 0;
  trace.push({ type: 'pick', cell: cur, amount: hand });

  let guard = 0;
  while (guard++ < 300) {
    // 1. Rải từng viên trong tay theo hướng step
    while (hand > 0) {
      cur = (cur + step + 12) % 12;
      board[cur].dan += 1;
      hand -= 1;
      trace.push({ type: 'drop', cell: cur, remaining: hand });
    }

    // 2. Xét ô kế tiếp ngay trước mặt
    const next = (cur + step + 12) % 12;
    const isNextQuan = next === 0 || next === 6;

    // Gặp ô Quan -> dừng lượt ngay (không bốc Quan, không nhảy qua Quan)
    if (isNextQuan) {
      trace.push({ type: 'stop', cell: next, reason: 'quan' });
      break;
    }

    // Ô Dân kế tiếp có quân -> bốc lên rải nối tiếp
    if (board[next].dan > 0) {
      hand = board[next].dan;
      board[next].dan = 0;
      cur = next;
      trace.push({ type: 'pick', cell: cur, amount: hand });
      continue;
    }

    // Ô Dân kế tiếp trống -> kiểm tra chuỗi ăn quân (cách 1 ô trống ăn ô tiếp theo)
    let checkEmpty = next;
    while (guard++ < 350) {
      if (checkEmpty === 0 || checkEmpty === 6) break;
      if (board[checkEmpty].quan > 0 || board[checkEmpty].dan > 0) break;

      const eatIdx = (checkEmpty + step + 12) % 12;
      const eatCell = board[eatIdx];
      const hasPrey = eatCell.quan > 0 || eatCell.dan > 0;
      if (!hasPrey) {
        // Cách 2 ô trống liên tiếp -> mất lượt
        trace.push({ type: 'stop', cell: eatIdx, reason: 'double_empty' });
        break;
      }

      // Ăn sạch ô eatIdx!
      gainedQuan += eatCell.quan;
      gainedDan += eatCell.dan;
      scores[role].quan += eatCell.quan;
      scores[role].dan += eatCell.dan;
      trace.push({
        type: 'eat',
        emptyCell: checkEmpty,
        cell: eatIdx,
        quan: eatCell.quan,
        dan: eatCell.dan,
      });
      board[eatIdx] = { quan: 0, dan: 0 };

      // Xét tiếp ô sau ô vừa ăn xem có trống để ăn liên hoàn nữa không
      checkEmpty = (eatIdx + step + 12) % 12;
      if (checkEmpty === 0 || checkEmpty === 6 || board[checkEmpty].quan > 0 || board[checkEmpty].dan > 0) {
        break;
      }
    }
    break;
  }

  // Kiểm tra kết thúc ván: cả 2 ô Quan đều sạch quân
  const gameOver = isGameEndedOnBoard(board);
  let winner = null;
  let finalTotals = null;

  if (gameOver) {
    // Tàn cuộc: mỗi bên hốt toàn bộ dân còn lại bên phía nhà mình
    [1, 2, 3, 4, 5].forEach((idx) => {
      scores.girl.dan += board[idx].dan;
      board[idx].dan = 0;
    });
    [7, 8, 9, 10, 11].forEach((idx) => {
      scores.boy.dan += board[idx].dan;
      board[idx].dan = 0;
    });

    const boyTotal = computePlayerTotalPoints(scores.boy);
    const girlTotal = computePlayerTotalPoints(scores.girl);
    finalTotals = { boy: boyTotal, girl: girlTotal };
    winner = boyTotal > girlTotal ? 'boy' : girlTotal > boyTotal ? 'girl' : 'draw';
  } else {
    // Nếu tới lượt đối phương mà 5 ô nhà đối phương trống -> tự rải 5 dân giúp đối phương sẵn sàng đi tiếp
    const nextRole = role === 'boy' ? 'girl' : 'boy';
    const refilled = ensureHomeHasStones(board, scores, nextRole);
    return {
      valid: true,
      board: refilled.board,
      scores: refilled.scores,
      nextTurn: nextRole,
      gainedQuan,
      gainedDan,
      gainedPoints: gainedQuan * QUAN_VALUE + gainedDan,
      trace,
      refilledForNext: refilled.refilled,
      gameOver: false,
      winner: null,
      finalTotals: null,
    };
  }

  return {
    valid: true,
    board,
    scores,
    nextTurn: role === 'boy' ? 'girl' : 'boy',
    gainedQuan,
    gainedDan,
    gainedPoints: gainedQuan * QUAN_VALUE + gainedDan,
    trace,
    refilledForNext: false,
    gameOver: true,
    winner,
    finalTotals,
  };
}
