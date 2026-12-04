-- Sample building-supply catalogue for the demo (prices in CAD).
-- Safe to run more than once: rows are only added when the name is new.
insert into public.products (name, price, category, unit, is_available)
select v.name, v.price, v.category, v.unit, true
from (values
  ('2x4x8 SPF Stud',                     4.98, 'Lumber',        'each'),
  ('2x6x10 Pressure Treated',           17.95, 'Lumber',        'each'),
  ('7/16" OSB Sheathing 4x8',           22.97, 'Lumber',        'sheet'),
  ('1/2" Drywall 4x8',                  16.47, 'Drywall',       'sheet'),
  ('All-Purpose Joint Compound 17L',    21.98, 'Drywall',       'pail'),
  ('Portland Cement 30kg',              13.98, 'Concrete',      'bag'),
  ('Concrete Mix 30kg',                  8.49, 'Concrete',      'bag'),
  ('10M Rebar 20ft',                    11.49, 'Concrete',      'each'),
  ('R20 Insulation Batts',              74.99, 'Insulation',    'bundle'),
  ('3" Deck Screws 5lb',                39.98, 'Fasteners',     'box'),
  ('Construction Adhesive 828ml',        7.97, 'Fasteners',     'tube'),
  ('1-1/2" ABS Pipe 10ft',              12.48, 'Plumbing',      'each')
) as v(name, price, category, unit)
where not exists (select 1 from public.products p where p.name = v.name);
