import React, { useEffect, useState } from 'react';

export default function FloatingHearts() {
  const [clickEffects, setClickEffects] = useState([]);

  // Bắt sự kiện click trên màn hình để tạo hiệu ứng Tết (hoa đào, lì xì, pháo hoa, tim yêu)
  useEffect(() => {
    const handleClick = (e) => {
      const sweetTetWords = [
        '🌸',
        '🧧',
        '🎆',
        '✨',
        'Chúc Mừng Năm Mới',
        'Vạn Sự Như Ý 🌸',
        'Lì Xì May Mắn 🧧',
        'Mãi Bên Nhau 💖',
        'An Khang Thịnh Vượng',
        'Thương Em ❤️',
      ];
      const randomWord = sweetTetWords[Math.floor(Math.random() * sweetTetWords.length)];

      const newEffect = {
        id: Date.now() + Math.random(),
        x: e.clientX,
        y: e.clientY,
        text: randomWord,
      };

      setClickEffects((prev) => [...prev.slice(-14), newEffect]);

      setTimeout(() => {
        setClickEffects((prev) => prev.filter((item) => item.id !== newEffect.id));
      }, 1450);
    };

    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  // Cánh hoa đào rơi nhẹ nhàng từ trên xuống
  const fallingPetals = [
    { left: '4%', delay: '0s', duration: '13s', size: '1.15rem', symbol: '🌸' },
    { left: '16%', delay: '4s', duration: '16s', size: '0.95rem', symbol: '🌸' },
    { left: '31%', delay: '2s', duration: '14s', size: '1.25rem', symbol: '🌸' },
    { left: '48%', delay: '6s', duration: '17s', size: '1rem', symbol: '💮' },
    { left: '63%', delay: '1s', duration: '15s', size: '1.2rem', symbol: '🌸' },
    { left: '78%', delay: '5s', duration: '13.5s', size: '1.05rem', symbol: '🌸' },
    { left: '91%', delay: '3s', duration: '16.5s', size: '1.2rem', symbol: '🌸' },
  ];

  // Lì xì, pháo hoa & tim bay bồng bềnh
  const backgroundItems = [
    { left: '9%', delay: '1s', duration: '18s', size: '1.2rem', symbol: '🧧' },
    { left: '24%', delay: '6s', duration: '16s', size: '1.1rem', symbol: '✨' },
    { left: '40%', delay: '3s', duration: '20s', size: '1.3rem', symbol: '🎆' },
    { left: '56%', delay: '8s', duration: '17s', size: '1.25rem', symbol: '💖' },
    { left: '71%', delay: '2s', duration: '19s', size: '1.2rem', symbol: '🧧' },
    { left: '86%', delay: '7s', duration: '15s', size: '1.1rem', symbol: '✨' },
  ];

  return (
    <div className="fixed inset-0 pointer-events-none z-10 overflow-hidden">
      {/* Đèn lồng & cành hoa đào trang trí 2 góc trên */}
      <div className="hidden sm:flex fixed top-14 left-3 z-10 flex-col items-center opacity-80 select-none">
        <span className="text-2xl -mb-1">🌸</span>
        <span className="swaying-lantern text-3xl drop-shadow-md">🏮</span>
      </div>
      <div className="hidden sm:flex fixed top-14 right-3 z-10 flex-col items-center opacity-80 select-none">
        <span className="text-2xl -mb-1">🌸</span>
        <span className="swaying-lantern text-3xl drop-shadow-md" style={{ animationDelay: '1.4s' }}>🏮</span>
      </div>

      {/* Cánh hoa đào rơi */}
      {fallingPetals.map((item, index) => (
        <span
          key={`petal-${index}`}
          className="falling-petal select-none opacity-75"
          style={{
            left: item.left,
            animationDelay: item.delay,
            animationDuration: item.duration,
            fontSize: item.size,
          }}
        >
          {item.symbol}
        </span>
      ))}

      {/* Lì xì, pháo hoa và ánh vàng bay */}
      {backgroundItems.map((item, index) => (
        <span
          key={`bg-${index}`}
          className="floating-heart select-none opacity-65"
          style={{
            left: item.left,
            animationDelay: item.delay,
            animationDuration: item.duration,
            fontSize: item.size,
          }}
        >
          {item.symbol}
        </span>
      ))}

      {/* Hiệu ứng chữ & icon Tết khi chạm màn hình */}
      {clickEffects.map((h) => (
        <div
          key={h.id}
          className="fixed pointer-events-none text-red-600 font-bold font-cursive select-none text-base md:text-lg drop-shadow-md z-50 whitespace-nowrap"
          style={{
            left: `${h.x - 24}px`,
            top: `${h.y - 25}px`,
            animation: 'popAndFade 1.4s ease-out forwards',
          }}
        >
          {h.text}
        </div>
      ))}

      <style>{`
        @keyframes popAndFade {
          0% {
            opacity: 1;
            transform: scale(0.65) translateY(0);
          }
          50% {
            opacity: 1;
            transform: scale(1.15) translateY(-25px);
          }
          100% {
            opacity: 0;
            transform: scale(1.3) translateY(-60px);
          }
        }
      `}</style>
    </div>
  );
}
