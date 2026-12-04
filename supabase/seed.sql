-- Sample building-supply catalogue for the demo (prices in CAD).
-- Safe to run more than once: rows are only added when the name is new.
insert into public.products (name, price, category, unit, is_available)
select v.name, v.price, v.category, v.unit, true
from (values
  -- Lumber
  ('2x4x8 SPF Stud',                     4.98, 'Lumber',          'each'),
  ('2x6x10 Pressure Treated',           17.95, 'Lumber',          'each'),
  ('7/16" OSB Sheathing 4x8',           22.97, 'Lumber',          'sheet'),
  -- Drywall
  ('1/2" Drywall 4x8',                  16.47, 'Drywall',         'sheet'),
  ('All-Purpose Joint Compound 17L',    21.98, 'Drywall',         'pail'),
  -- Concrete
  ('Portland Cement 30kg',              13.98, 'Concrete',        'bag'),
  ('Concrete Mix 30kg',                  8.49, 'Concrete',        'bag'),
  ('10M Rebar 20ft',                    11.49, 'Concrete',        'each'),
  -- Insulation
  ('R20 Insulation Batts',              74.99, 'Insulation',      'bundle'),
  -- Fasteners
  ('3" Deck Screws 5lb',                39.98, 'Fasteners',       'box'),
  ('Construction Adhesive 828ml',        7.97, 'Fasteners',       'tube'),
  -- Plumbing
  ('1-1/2" ABS Pipe 10ft',              12.48, 'Plumbing',        'each'),

  -- Electrical
  ('14/2 NMD90 Copper Wire 75m',       129.00, 'Electrical',      'roll'),
  ('15A Single-Pole Light Switch',       2.49, 'Electrical',      'each'),
  ('Octagon Electrical Box',             3.29, 'Electrical',      'each'),
  -- Paint
  ('Interior Eggshell Paint 3.78L',     54.99, 'Paint',           'can'),
  ('Painter''s Tape 48mm x 55m',         9.98, 'Paint',           'roll'),
  -- Tools
  ('25ft Tape Measure',                 24.97, 'Tools',           'each'),
  ('Retractable Utility Knife',         14.98, 'Tools',           'each'),
  -- Roofing
  ('Architectural Asphalt Shingles',    42.97, 'Roofing',         'bundle'),
  ('1-1/4" Roofing Nails 5lb',          21.48, 'Roofing',         'box'),
  -- Safety
  ('Type 1 Hard Hat',                   24.98, 'Safety',          'each'),
  ('High-Visibility Safety Vest',       12.98, 'Safety',          'each'),
  -- Flooring
  ('Vinyl Plank Flooring 20 sq ft',     59.98, 'Flooring',        'box'),
  -- Doors & Windows
  ('30" Pre-Hung Interior Door',       149.00, 'Doors & Windows', 'each')
) as v(name, price, category, unit)
where not exists (select 1 from public.products p where p.name = v.name);
