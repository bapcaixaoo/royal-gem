import { useState } from 'react';
import { GameIcon } from './GameIcon';

interface IntroModalProps {
  onClose: () => void;
}

const SLIDES = [
  {
    title: '1. Ba Cách Thắng Song Song',
    icon: 'trophy',
    art: ['trophy', 'crown_b', 'diamond'],
    points: [
      'Đạt 20 Điểm Uy Tín (gồm Thẻ Phát Triển và Thẻ Hoàng Gia).',
      'Sưu tầm đủ 10 Vương Miện trên bài đã mua.',
      'Đạt 10 Điểm Độc Tôn trên cùng 1 màu đá quý (Hoàng Gia không cộng vào mốc này).',
    ],
  },
  {
    title: '2. Bảng Ngọc 5x5 & Cuộn Đặc Quyền',
    icon: 'cards_shuffle',
    art: ['ruby', 'pearl', 'sapphire'],
    points: [
      'Chạm hoặc vuốt chọn 1-3 viên liền kề nhau trên cùng hàng, cột hoặc đường chéo.',
      'Nếu lấy 3 viên cùng màu, 2 Ngọc Trai, hoặc Refill bảng -> tặng đối thủ 1 Cuộn Đặc Quyền.',
      'Dùng Cuộn trước hành động chính để bốc lẻ 1 viên (không lấy Vàng).',
    ],
  },
  {
    title: '3. Mua Bài, Giữ Bài & 5 Hiệu Ứng',
    icon: 'card_add',
    art: ['cards_fan', 'tokens_stack', 'gold'],
    points: [
      'Chạm thẻ bài để mở bảng chi tiết: Mua ngay (viền xanh sáng) hoặc Giữ bài (+1 Vàng).',
      '5 hiệu ứng thẻ: Thêm Lượt, Sao Chép Màu, Lấy Cùng Màu, Nhận Cuộn, Cướp Ngọc.',
      'Giữ tối đa 10 viên ngọc cuối lượt. Thẻ giữ bài tối đa 3 lá.',
    ],
  },
  {
    title: '4. Thẻ Hoàng Gia (Mốc 3 & 6)',
    icon: 'crown_b',
    art: ['chess_queen', 'crown_b', 'chess_king'],
    points: [
      'Đạt mốc 3 và 6 Vương Miện để chọn ngay 1 trong 4 Thẻ Hoàng Gia.',
      'Mỗi Thẻ Hoàng Gia mang lại 2-3 Điểm Uy Tín cùng hiệu ứng mạnh.',
      'Mẹo: Theo dõi Radar Đe Dọa ở góc trên để chặn đối thủ kịp lúc!',
    ],
  },
];

export function IntroModal({ onClose }: IntroModalProps) {
  const [idx, setIdx] = useState(0);
  const slide = SLIDES[idx];

  return (
    <div className="backdrop center" role="dialog" aria-modal="true">
      <div className="modal-card">
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontWeight: 800, fontSize: 15 }}>
            <GameIcon name={slide.icon} size={22} />
            <span>Sổ Luật Nhanh</span>
          </div>
          <button className="btn btn-sm" style={{ flex: '0 0 auto' }} onClick={onClose}>
            Bỏ qua (Skip)
          </button>
        </div>

        <div
          style={{
            background: 'var(--surface-card)',
            border: '1px solid var(--border)',
            borderRadius: 12,
            padding: 14,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
            minHeight: 168,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 12, padding: '6px 0' }}>
            {slide.art.map((iconName, i) => (
              <GameIcon key={i} name={iconName} size={i === 1 ? 34 : 26} />
            ))}
          </div>
          <div style={{ fontSize: 16, fontWeight: 800, color: 'var(--affordable)' }}>{slide.title}</div>
          <ul style={{ margin: 0, paddingLeft: 18, display: 'flex', flexDirection: 'column', gap: 7, fontSize: 13.5, lineHeight: 1.45 }}>
            {slide.points.map((p, i) => (
              <li key={i}>{p}</li>
            ))}
          </ul>
        </div>

        <div style={{ display: 'flex', justifyContent: 'center', gap: 6 }}>
          {SLIDES.map((_, i) => (
            <button
              key={i}
              onClick={() => setIdx(i)}
              style={{
                width: i === idx ? 22 : 8,
                height: 8,
                borderRadius: 99,
                background: i === idx ? 'var(--cta)' : 'var(--border)',
                transition: 'width 0.2s ease',
              }}
              aria-label={`Trang ${i + 1}`}
            />
          ))}
        </div>

        <div style={{ display: 'flex', gap: 8 }}>
          <button
            className="btn"
            disabled={idx === 0}
            onClick={() => setIdx((v) => Math.max(0, v - 1))}
          >
            <GameIcon name="arrow_left" size={16} /> Trước
          </button>
          {idx < SLIDES.length - 1 ? (
            <button className="btn btn-primary" onClick={() => setIdx((v) => v + 1)}>
              Tiếp <GameIcon name="arrow_right" size={16} dark />
            </button>
          ) : (
            <button className="btn btn-buy" onClick={onClose}>
              <GameIcon name="checkmark" size={16} dark /> Sẵn Sàng!
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
