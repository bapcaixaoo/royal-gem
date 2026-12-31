import type {
  CardAbility,
  CardBonusType,
  EmoteId,
  GemType,
  RegularGem,
  WinReason,
} from '@royal-gem/shared';

export const GEM_META: Record<
  GemType,
  {
    label: string;
    short: string;
    color: string;
    bg: string;
    softBg: string;
    borderColor: string;
    shapeIcon: string;
    img: string;
    chipImg?: string;
  }
> = {
  ruby: {
    label: 'Hồng Ngọc',
    short: 'R',
    color: '#EF4444',
    bg: '#991B1B',
    softBg: 'rgba(239, 68, 68, 0.24)',
    borderColor: 'rgba(239, 68, 68, 0.65)',
    shapeIcon: 'suit_hearts',
    img: '/assets/gems/ruby.webp',
    chipImg: '/assets/chips/ruby.webp',
  },
  sapphire: {
    label: 'Lam Ngọc',
    short: 'S',
    color: '#3B82F6',
    bg: '#1E40AF',
    softBg: 'rgba(59, 130, 246, 0.24)',
    borderColor: 'rgba(59, 130, 246, 0.68)',
    shapeIcon: 'suit_diamonds',
    img: '/assets/gems/sapphire.webp',
    chipImg: '/assets/chips/sapphire.webp',
  },
  emerald: {
    label: 'Lục Ngọc',
    short: 'E',
    color: '#10B981',
    bg: '#065F46',
    softBg: 'rgba(16, 185, 129, 0.24)',
    borderColor: 'rgba(16, 185, 129, 0.68)',
    shapeIcon: 'suit_clubs',
    img: '/assets/gems/emerald.webp',
    chipImg: '/assets/chips/emerald.webp',
  },
  diamond: {
    label: 'Kim Cương',
    short: 'D',
    color: '#E2E8F0',
    bg: '#475569',
    softBg: 'rgba(226, 232, 240, 0.22)',
    borderColor: 'rgba(226, 232, 240, 0.70)',
    shapeIcon: 'hexagon',
    img: '/assets/gems/diamond.webp',
    chipImg: '/assets/chips/diamond.webp',
  },
  onyx: {
    label: 'Hắc Ngọc',
    short: 'O',
    color: '#94A3B8',
    bg: '#1E293B',
    softBg: 'rgba(71, 85, 105, 0.34)',
    borderColor: 'rgba(148, 163, 184, 0.65)',
    shapeIcon: 'suit_spades',
    img: '/assets/gems/onyx.webp',
    chipImg: '/assets/chips/onyx.webp',
  },
  pearl: {
    label: 'Ngọc Trai',
    short: 'P',
    color: '#E879F9',
    bg: '#86198F',
    softBg: 'rgba(232, 121, 249, 0.26)',
    borderColor: 'rgba(232, 121, 249, 0.76)',
    shapeIcon: 'rhombus',
    img: '/assets/gems/pearl.webp',
  },
  gold: {
    label: 'Vàng Đa Năng',
    short: 'G',
    color: '#FACC15',
    bg: '#854D0E',
    softBg: 'rgba(250, 204, 21, 0.26)',
    borderColor: 'rgba(250, 204, 21, 0.82)',
    shapeIcon: 'crown_a',
    img: '/assets/gems/gold.webp',
  },
};

export const CARD_THEME: Record<
  CardBonusType,
  {
    label: string;
    bgGradient: string;
    accent: string;
    glow: string;
    badgeBg: string;
    border: string;
    textOnAccent: string;
  }
> = {
  ruby: {
    label: 'Hồng Ngọc',
    bgGradient: 'linear-gradient(155deg, #5C1422 0%, #2D0B14 100%)',
    accent: '#EF4444',
    glow: 'rgba(239, 68, 68, 0.34)',
    badgeBg: 'rgba(153, 27, 27, 0.85)',
    border: '#EF4444',
    textOnAccent: '#FFFFFF',
  },
  sapphire: {
    label: 'Lam Ngọc',
    bgGradient: 'linear-gradient(155deg, #102C60 0%, #0A1838 100%)',
    accent: '#3B82F6',
    glow: 'rgba(59, 130, 246, 0.34)',
    badgeBg: 'rgba(30, 64, 175, 0.85)',
    border: '#3B82F6',
    textOnAccent: '#FFFFFF',
  },
  emerald: {
    label: 'Lục Ngọc',
    bgGradient: 'linear-gradient(155deg, #0C3F30 0%, #07221B 100%)',
    accent: '#10B981',
    glow: 'rgba(16, 185, 129, 0.34)',
    badgeBg: 'rgba(6, 95, 70, 0.85)',
    border: '#10B981',
    textOnAccent: '#052E16',
  },
  diamond: {
    label: 'Kim Cương',
    bgGradient: 'linear-gradient(155deg, #475569 0%, #253042 100%)',
    accent: '#E2E8F0',
    glow: 'rgba(226, 232, 240, 0.30)',
    badgeBg: 'rgba(71, 85, 105, 0.90)',
    border: '#E2E8F0',
    textOnAccent: '#0F172A',
  },
  onyx: {
    label: 'Hắc Ngọc',
    bgGradient: 'linear-gradient(155deg, #2A2E3D 0%, #12151F 100%)',
    accent: '#94A3B8',
    glow: 'rgba(148, 163, 184, 0.28)',
    badgeBg: 'rgba(30, 41, 59, 0.92)',
    border: '#94A3B8',
    textOnAccent: '#0F172A',
  },
  copy_color: {
    label: 'Sao Chép Màu',
    bgGradient: 'linear-gradient(145deg, #3B1D5E 0%, #16334E 52%, #4A3312 100%)',
    accent: '#C084FC',
    glow: 'rgba(192, 132, 252, 0.36)',
    badgeBg: 'rgba(88, 28, 135, 0.88)',
    border: '#FACC15',
    textOnAccent: '#1E1033',
  },
  none: {
    label: 'Trung Lập',
    bgGradient: 'linear-gradient(155deg, #42301C 0%, #21170D 100%)',
    accent: '#D97706',
    glow: 'rgba(217, 119, 6, 0.30)',
    badgeBg: 'rgba(146, 64, 14, 0.85)',
    border: '#D97706',
    textOnAccent: '#FFFFFF',
  },
};

export const BOARD_CELL_THEME: Record<
  GemType,
  { bg: string; border: string; glow: string }
> = {
  ruby: {
    bg: 'linear-gradient(145deg, rgba(239, 68, 68, 0.24), rgba(127, 29, 29, 0.42))',
    border: 'rgba(239, 68, 68, 0.65)',
    glow: 'rgba(239, 68, 68, 0.28)',
  },
  sapphire: {
    bg: 'linear-gradient(145deg, rgba(59, 130, 246, 0.24), rgba(30, 58, 138, 0.42))',
    border: 'rgba(59, 130, 246, 0.68)',
    glow: 'rgba(59, 130, 246, 0.28)',
  },
  emerald: {
    bg: 'linear-gradient(145deg, rgba(16, 185, 129, 0.24), rgba(6, 78, 59, 0.42))',
    border: 'rgba(16, 185, 129, 0.68)',
    glow: 'rgba(16, 185, 129, 0.28)',
  },
  diamond: {
    bg: 'linear-gradient(145deg, rgba(226, 232, 240, 0.22), rgba(100, 116, 139, 0.36))',
    border: 'rgba(226, 232, 240, 0.70)',
    glow: 'rgba(226, 232, 240, 0.25)',
  },
  onyx: {
    bg: 'linear-gradient(145deg, rgba(71, 85, 105, 0.34), rgba(15, 23, 42, 0.72))',
    border: 'rgba(148, 163, 184, 0.65)',
    glow: 'rgba(148, 163, 184, 0.22)',
  },
  pearl: {
    bg: 'linear-gradient(145deg, rgba(232, 121, 249, 0.26), rgba(112, 26, 117, 0.45))',
    border: 'rgba(232, 121, 249, 0.76)',
    glow: 'rgba(232, 121, 249, 0.34)',
  },
  gold: {
    bg: 'linear-gradient(145deg, rgba(250, 204, 21, 0.26), rgba(133, 77, 14, 0.48))',
    border: 'rgba(250, 204, 21, 0.82)',
    glow: 'rgba(250, 204, 21, 0.36)',
  },
};

export const ROYAL_THEME: Record<
  string,
  {
    portraitIcon: string;
    gem: RegularGem;
    accent: string;
    bgGradient: string;
    border: string;
  }
> = {
  royal_queen: {
    portraitIcon: 'chess_queen',
    gem: 'emerald',
    accent: '#10B981',
    bgGradient: 'linear-gradient(145deg, #4A3510 0%, #103A2B 58%, #231908 100%)',
    border: '#FACC15',
  },
  royal_duke: {
    portraitIcon: 'chess_rook',
    gem: 'ruby',
    accent: '#EF4444',
    bgGradient: 'linear-gradient(145deg, #4A3510 0%, #4E1421 58%, #231908 100%)',
    border: '#FACC15',
  },
  royal_chancellor: {
    portraitIcon: 'chess_bishop',
    gem: 'sapphire',
    accent: '#3B82F6',
    bgGradient: 'linear-gradient(145deg, #4A3510 0%, #112A58 58%, #231908 100%)',
    border: '#FACC15',
  },
  royal_emperor: {
    portraitIcon: 'chess_king',
    gem: 'diamond',
    accent: '#E2E8F0',
    bgGradient: 'linear-gradient(145deg, #543D12 0%, #374151 55%, #231908 100%)',
    border: '#FACC15',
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
