export type PostStatus = "scheduled" | "posted";
export type PostTrigger = "manual" | "auto";

export interface ScheduledPost {
  id:            string;
  signalId:      string;
  platform:      string;
  hook:          string;
  caption:       string;
  hashtags:      string[];
  scheduledTime: string; // ISO
  trigger:       PostTrigger;
  status:        PostStatus;
  postId?:       string; // assigned on simulate-post
  postedAt?:     string; // ISO
}
