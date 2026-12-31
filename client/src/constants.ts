import type { CardAbility, EmoteId, GemType, RegularGem, WinReason } from '@royal-gem/shared';

export const GEM_META: Record<
  GemType,
  { label: string; short: string; color: string; bg: string; shapeIcon: string; img: string }
> = {
  ruby: {
    label: 'Hồng Ngọc',
    short: 'R',
    color: '#EF4444',
    bg: '#991B1B',
    shapeIcon: 'suit_hearts',
    img: '/assets/gems/ruby.webp',
  },
  sapphire: {
    label: 'Lam Ngọc',
    short: 'S',
    color: '#3B82F6',
    bg: '#1E40AF',
    shapeIcon: 'suit_diamonds',
    img: '/assets/gems/sapphire.webp',
  },
  emerald: {
    label: 'Lục Ngọc',
    short: 'E',
    color: '#10B981',
    bg: '#065F46',
    shapeIcon: 'suit_clubs',
    img: '/assets/gems/emerald.webp',
  },
  diamond: {
    label: 'Kim Cương',
    short: 'D',
    color: '#E2E8F0',
    bg: '#475569',
    shapeIcon: 'hexagon',
    img: '/assets/gems/diamond.webp',
  },
  onyx: {
    label: 'Hắc Ngọc',
    short: 'O',
    color: '#64748B',
    bg: '#1E293B',
    shapeIcon: 'suit_spades',
    img: '/assets/gems/onyx.webp',
  },
  pearl: {
    label: 'Ngọc Trai',
    short: 'P',
    color: '#E879F9',
    bg: '#86198F',
    shapeIcon: 'rhombus',
    img: '/assets/gems/pearl.webp',
  },
  gold: {
    label: 'Vàng Đa Năng',
    short: 'G',
    color: '#FACC15',
    bg: '#854D0E',
    shapeIcon: 'crown_a',
    img: '/assets/gems/gold.webp',
  },
};

export const REGULAR_GEM_LIST: ReadonlyArray<RegularGem> = [
  'ruby',
  'sapphire',
  'emerald',
  'diamond',
  'onyx',
];

export const ABILITY_META: Record<CardAbility, { label: string; desc: string; icon: string }> = {
  extra_turn: {
    label: 'Thêm Lượt',
    desc: 'Đi thêm ngay 1 lượt liên tiếp sau khi kết thúc lượt này.',
    icon: 'arrow_rotate',
  },
  copy_color: {
    label: 'Sao Chép Màu',
    desc: 'Chọn 1 màu thẻ bạn đã có để cộng giảm giá và điểm Độc Tôn.',
    icon: 'cards_shuffle',
  },
  take_matching_gem: {
    label: 'Lấy Cùng Màu',
    desc: 'Lấy thêm 1 viên cùng màu bonus trên bảng 5x5 (nếu còn).',
    icon: 'token_add',
  },
  gain_privilege: {
    label: 'Nhận Cuộn',
    desc: 'Nhận ngay 1 Cuộn Đặc Quyền (từ kho hoặc cướp của đối thủ).',
    icon: 'book_open',
  },
  steal_gem: {
    label: 'Cướp Ngọc',
    desc: 'Cướp 1 viên ngọc bất kỳ (trừ Vàng) từ tay đối thủ.',
    icon: 'hand_token',
  },
};

export const WIN_REASON_LABEL: Record<WinReason, string> = {
  PRESTIGE: 'Thắng Điểm Uy Tín (20+)',
  CROWNS: 'Thắng Vương Miện (10+)',
  MONOCHROME: 'Thắng Độc Tôn 1 Màu (10+)',
  TIEBREAK: 'Phân Định Tie-Break',
  RESIGN: 'Đối Thủ Đầu Hàng',
};

export const EMOTE_LIST: ReadonlyArray<{ id: EmoteId; label: string }> = [
  { id: 'emote_face_happy', label: 'Chào!' },
  { id: 'emote_idea', label: 'Cao tay!' },
  { id: 'emote_exclamation', label: 'Căng!' },
  { id: 'emote_star', label: 'Đỉnh!' },
  { id: 'emote_laugh', label: 'Haha!' },
  { id: 'emote_drops', label: 'Toát mồ hôi' },
];

export const MEDAL_META: ReadonlyArray<{
  id: string;
  label: string;
  desc: string;
  icon: string;
}> = [
  { id: 'first_win', label: 'Khởi Đầu Huy Hoàng', desc: 'Thắng trận đầu tiên', icon: 'star' },
  { id: 'prestige_master', label: 'Bậc Thầy Uy Tín', desc: 'Thắng bằng 20+ Điểm Uy Tín', icon: 'award' },
  { id: 'crown_king', label: 'Vua Vương Miện', desc: 'Thắng bằng 10+ Vương Miện', icon: 'crown_b' },
  { id: 'mono_pure', label: 'Thuần Khiết 1 Màu', desc: 'Thắng bằng Độc Tôn 1 Màu', icon: 'diamond' },
  { id: 'streak_3', label: 'Chuỗi Thắng 3', desc: 'Đạt chuỗi 3 trận thắng liên tiếp', icon: 'trophy' },
  { id: 'hard_slayer', label: 'Hạ Gục Bot Khó', desc: 'Chiến thắng trước Bot AI Khó', icon: 'user_robot' },
  { id: 'puzzle_master', label: 'Đại Cao Thủ Giải Đố', desc: 'Giải xong toàn bộ 7 màn thử thách', icon: 'book_open' },
];
