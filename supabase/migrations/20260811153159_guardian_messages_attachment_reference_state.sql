begin;

alter table public.message_attachments
  add column transfer_status text not null default 'pending'
  check (transfer_status in ('pending', 'uploaded', 'failed'));
alter table public.message_attachments alter column object_path drop not null;

drop trigger if exists guardian_attachments_broadcast on public.message_attachments;
create trigger guardian_attachments_broadcast
after insert or update or delete on public.message_attachments
for each row execute function guardian_private.broadcast_message_change();

comment on column public.message_attachments.transfer_status is 'Binary upload remains pending until HQ approves MIME, size, and retention policy.';

commit;
