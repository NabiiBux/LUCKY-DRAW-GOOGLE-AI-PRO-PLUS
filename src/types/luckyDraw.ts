export interface LuckyDrawEntry {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  ticketCode: string;
  agreedTerms: boolean;
  confirmedYouTubeSubscribe: boolean;
  confirmedVideoShare: boolean;
  confirmedFacebookLikeShare: boolean;
  isWinner: boolean;
  createdAt: Date | null;
}

export interface DrawRecord {
  id: string;
  title: string;
  winnerCount: number;
  poolSize: number;
  winnerIds: string[];
  winnerNames: string[];
  winnerEmails: string[];
  winnerTickets: string[];
  createdBy: string;
  createdAt: Date | null;
}

export interface CampaignConfig {
  campaignTitle: string;
  prizeName: string;
  defaultWinnerCount: number;
  registrationOpen: boolean;
  youtubeChannelUrl: string;
  youtubeVideoUrl: string;
  facebookPageUrl: string;
  updatedAt?: Date | null;
}

export const DEFAULT_CAMPAIGN_CONFIG: CampaignConfig = {
  campaignTitle: 'GNB Mentor Lucky Draw',
  prizeName: 'Gemini Family Invite',
  defaultWinnerCount: 5,
  registrationOpen: true,
  youtubeChannelUrl: 'https://www.youtube.com/@gnbmentor.',
  youtubeVideoUrl: 'https://www.youtube.com/@gnbmentor./videos',
  facebookPageUrl: 'https://www.facebook.com/gnbmentorr',
};

export const GNB_MENTOR_LINKS = {
  youtube: 'https://www.youtube.com/@gnbmentor.',
  youtubeVideos: 'https://www.youtube.com/@gnbmentor./videos',
  facebook: 'https://www.facebook.com/gnbmentorr',
  instagram: 'https://www.instagram.com/gnbmentor',
  pinterest: 'https://www.pinterest.com/gnbmentor',
  website: 'https://gnbmentor.com',
  phoneDisplay: '+92 302 3167793',
  whatsappUrl: 'https://wa.me/923023167793',
  email: 'admin@gnbmentor.com',
} as const;

export const ENTRY_LIMITS = {
  firstNameMin: 1,
  firstNameMax: 60,
  lastNameMin: 1,
  lastNameMax: 60,
  emailMin: 5,
  emailMax: 120,
  ticketMin: 4,
  ticketMax: 24,
  titleMax: 120,
  urlMax: 300,
  maxWinnersPerDraw: 100,
  maxPoolSize: 10000,
} as const;

export const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
export const TICKET_REGEX = /^[A-Z0-9-]+$/;
export const ADMIN_BOOTSTRAP_EMAIL = 'admin@gnbmentor.com';
