-- Let players pick Abkhazia (აფხაზეთი) as their region.
alter table public.profiles drop constraint profiles_region_check;

alter table public.profiles add constraint profiles_region_check check (
  region = any (array[
    'tbilisi', 'adjara', 'guria', 'imereti', 'kakheti', 'kvemo_kartli',
    'mtskheta_mtianeti', 'racha_lechkhumi', 'samegrelo_zemo_svaneti',
    'samtskhe_javakheti', 'shida_kartli', 'abkhazia'
  ]::text[])
);
