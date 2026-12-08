-- Perfiles para los usuarios de prueba (deben existir previamente en Authentication > Users).
-- Ajustar los correos a los usuarios reales.

insert into public.edificios (id, nombre)
values ('00000000-0000-0000-0000-000000000001', 'Edificio CareMe Demo')
on conflict do nothing;

insert into public.perfiles (id, nombre, apartamento, rol, edificio_id)
select u.id, v.nombre, v.apartamento, v.rol::public.rol_usuario,
       '00000000-0000-0000-0000-000000000001'
from (values
  ('residente1@careme.test', 'Ana Residente',   '101', 'residente'),
  ('residente2@careme.test', 'Luis Residente',  '502', 'residente'),
  ('admin@careme.test',      'Admin Edificio',  null,  'administrador')
) as v(email, nombre, apartamento, rol)
join auth.users u on u.email = v.email
on conflict (id) do nothing;

-- Verificación: deben aparecer los 3 perfiles
select p.nombre, p.rol, p.apartamento, u.email
from public.perfiles p join auth.users u on u.id = p.id;
