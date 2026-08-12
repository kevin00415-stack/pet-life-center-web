begin;

create index conversations_created_by_idx on public.conversations(created_by);
create index message_attachments_message_conversation_idx on public.message_attachments(message_id, conversation_id);
create index message_attachments_uploader_idx on public.message_attachments(uploader_id, created_at desc);
create index message_receipts_message_conversation_idx on public.message_receipts(message_id, conversation_id);
create index message_receipts_user_idx on public.message_receipts(user_id, updated_at desc);

commit;
