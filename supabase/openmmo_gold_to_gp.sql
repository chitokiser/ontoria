-- Deprecated. Direct conversion from the linked character balance is disabled.
-- Use openmmo_operator_deposit_to_gp.sql for operator-confirmed deposits.
drop function if exists public.convert_openmmo_gold_to_gp(bigint);
delete from public.economy_settings where key = 'openmmo_gold_to_gp_rate';
