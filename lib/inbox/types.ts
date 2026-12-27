export type Channel = "email" | "facebook" | "instagram" | "whatsapp";

export interface NewMessage {
  channel: Channel;
  thread: string;
  sender_name: string;
  direction: "in" | "out";
  subject: string;
  body: string;
  external_id: string;
  created_at: string;
}

export interface InboxSettings {
  imap_user: string;
  imap_password: string;
  meta_verify_token: string;
  meta_app_secret: string;
  meta_page_token: string;
  whatsapp_token: string;
  whatsapp_phone_id: string;
  whatsapp_template: string;
  instagram_id: string;
  google_client_id: string;
  google_client_secret: string;
}
