-- Deprecated. The verified-deposit flow applies a fixed rate of 10,000 GP per 1g.
delete from public.economy_settings where key = 'openmmo_gold_to_gp_rate';
