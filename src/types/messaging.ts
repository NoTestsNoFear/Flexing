export type ConversationType = "agent_inquiry" | "direct_message";
export type ConversationRole = "initiator" | "owner";
export type MessageSenderType = "user" | "agent";

export interface ConversationParticipant {
  profileId: string;
  role: ConversationRole;
  displayName: string;
  avatarUrl?: string;
  lastReadAt: string;
}

export interface ConversationPreview {
  id: string;
  type: ConversationType;
  agentId?: string;
  agentName?: string;
  postId?: string;
  postTitle?: string;
  participants: ConversationParticipant[];
  lastMessage?: {
    content: string;
    senderType: MessageSenderType;
    senderName: string;
    createdAt: string;
  };
  unreadCount: number;
  updatedAt: string;
}

export interface ConversationDetail {
  id: string;
  type: ConversationType;
  agentId?: string;
  agentName?: string;
  agentDescription?: string;
  postId?: string;
  postTitle?: string;
  ownerTookOver: boolean;
  participants: ConversationParticipant[];
  createdAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  senderType: MessageSenderType;
  senderProfileId?: string;
  senderName: string;
  senderAvatarUrl?: string;
  agentId?: string;
  content: string;
  createdAt: string;
}
