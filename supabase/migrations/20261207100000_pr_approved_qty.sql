-- Purchase request items: the approver approves a qty of their own, which can
-- differ from what was requested; the requested qty stays as asked.
alter table public.purchase_request_items
  add column if not exists approved_qty numeric;

alter table public.purchase_request_items
  drop constraint if exists purchase_request_items_approved_qty_positive;
alter table public.purchase_request_items
  add constraint purchase_request_items_approved_qty_positive check (approved_qty is null or approved_qty > 0);

-- Items approved before this: what was approved is the qty on the item then.
update public.purchase_request_items
set approved_qty = qty
where status = 'approved' and approved_qty is null;

-- The items had no update or delete policy, and inserting needed a pending
-- request, so approving an item from the web (and editing a draft's items)
-- changed nothing. Approvers review items; the requester changes the items of
-- their own draft or pending request.
drop policy if exists "auth insert purchase_request_items" on public.purchase_request_items;
drop policy if exists "perm write purchase_request_items insert" on public.purchase_request_items;
drop policy if exists "perm write purchase_request_items update" on public.purchase_request_items;
drop policy if exists "perm write purchase_request_items delete" on public.purchase_request_items;

create policy "perm write purchase_request_items insert"
  on public.purchase_request_items for insert to authenticated
  with check (
    is_admin() or has_permission('purchasing:approve')
    or exists (
      select 1 from public.purchase_requests pr
      where pr.id = purchase_request_items.request_id
        and pr.created_by = auth.uid()
        and pr.status::text in ('draft', 'pending')
    )
  );

create policy "perm write purchase_request_items update"
  on public.purchase_request_items for update to authenticated
  using (is_admin() or has_permission('purchasing:approve'))
  with check (is_admin() or has_permission('purchasing:approve'));

create policy "perm write purchase_request_items delete"
  on public.purchase_request_items for delete to authenticated
  using (
    is_admin() or has_permission('purchasing:approve')
    or exists (
      select 1 from public.purchase_requests pr
      where pr.id = purchase_request_items.request_id
        and pr.created_by = auth.uid()
        and pr.status::text in ('draft', 'pending')
    )
  );
