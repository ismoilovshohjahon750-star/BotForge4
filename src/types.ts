export type BotStatus = 'stopped' | 'running' | 'error';
export type PlanType = 'free' | 'pro' | 'vip';
export type LogLevel = 'info' | 'warn' | 'error';

export interface Profile {
  id: string;
  email: string;
  displayName?: string;
  createdAt: string;
  agreedToTerms?: boolean;
  termsAgreedAt?: string;
  isOnline?: boolean;
  lastSeen?: any;
}

export interface UserRole {
  userId: string;
  role: 'admin' | 'user';
}

export interface Bot {
  id: string;
  userId: string;
  projectId?: string | null;
  userEmail?: string;
  name: string;
  language: string;
  status: BotStatus;
  entryPoint?: string;
  uptimeStart?: string;
  createdAt: string;
}

export interface HostedSite {
  id: string;
  projectId?: string | null;
  name: string;
  subdomain: string;
  status: string;
  framework?: string;
  entry_file?: string;
  web_root?: string;
  created_at: string;
  updated_at?: string;
  url: string;
  liveUrl: string;
}

export interface Project {
  id: string;
  name: string;
  description?: string;
  created_at: string;
  updated_at?: string;
  botsCount: number;
  sitesCount: number;
  servicesCount: number;
  runningBotsCount: number;
  bots: Bot[];
  sites: HostedSite[];
}

export interface BotLog {
  id: string;
  botId: string;
  message: string;
  level: LogLevel;
  createdAt: string;
}

export interface Subscription {
  userId: string;
  plan: PlanType;
  expiresAt?: string;
}

export interface ChatFileItem {
  filename: string;
  content: string;
}

export interface ChatSecretItem {
  key: string;
  description: string;
  placeholder?: string;
}

export interface ChatMessageItem {
  role: 'user' | 'model';
  content: string;
  isCustomMarkdown?: boolean;
  files?: ChatFileItem[];
  secrets?: ChatSecretItem[];
  projectMeta?: {
    projectType?: string;
    stack?: string;
    label?: string;
  };
}

export interface ChatHistory {
  id: string;
  userId: string;
  persona: 'Agent' | 'Coding' | 'Code Expert';
  text: string;
  messages?: ChatMessageItem[];
  timestamp: any;
  pinned?: boolean;
}
