-- Short quote form enquiries are private: their own source, so they can never be approved onto the public board.
alter table public.sourcing_requests drop constraint if exists sourcing_requests_source_check;
alter table public.sourcing_requests add constraint sourcing_requests_source_check check (source in ('direct', 'promoted_from_quote', 'quote_form'));

-- Enquiries the short form already saved.
update public.sourcing_requests set source = 'quote_form'
 where source = 'direct' and status = 'pending' and description like '%Product: %' and description like '%Quantity: %' and description like '%Country: %';
