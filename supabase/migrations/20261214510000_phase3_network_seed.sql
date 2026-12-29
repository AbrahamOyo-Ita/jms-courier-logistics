-- Launch geography and route inventory. Rates are intentionally unpublished
-- placeholders; staff must approve replacements before checkout can charge them.
insert into public.countries(code,name,currency) values
  ('NG','Nigeria','NGN'),('GH','Ghana','GHS');
insert into public.regions(id,country_code,name) values
  ('NG-CR','NG','Cross River'),('NG-AK','NG','Akwa Ibom'),('NG-LA','NG','Lagos'),
  ('NG-FC','NG','Federal Capital Territory'),('NG-RI','NG','Rivers'),
  ('NG-EN','NG','Enugu'),('NG-KN','NG','Kano'),('NG-OY','NG','Oyo'),
  ('GH-AA','GH','Greater Accra'),('GH-AH','GH','Ashanti');
insert into public.cities(id,region_id,country_code,name,lat,lng) values
  ('calabar','NG-CR','NG','Calabar',4.9757,8.3417),
  ('uyo','NG-AK','NG','Uyo',5.0377,7.9128),
  ('lagos','NG-LA','NG','Lagos',6.5244,3.3792),
  ('abuja','NG-FC','NG','Abuja',9.0765,7.3986),
  ('port-harcourt','NG-RI','NG','Port Harcourt',4.8156,7.0498),
  ('enugu','NG-EN','NG','Enugu',6.4584,7.5464),
  ('kano','NG-KN','NG','Kano',12.0022,8.592),
  ('ibadan','NG-OY','NG','Ibadan',7.3775,3.947),
  ('accra','GH-AA','GH','Accra',5.6037,-0.187),
  ('kumasi','GH-AH','GH','Kumasi',6.6885,-1.6244);
insert into public.offices(id,city_id,name,address,kind,lat,lng) values
  ('calabar-head-office','calabar','JMS Office, Calabar',
   '5 Akim Road, Calabar, Cross River State, Nigeria','head_office',4.9757,8.3417);

insert into public.routes(id,origin_city_id,destination_city_id,service_tier,is_active,
  transit_days_min,transit_days_max,requires_customs,notes)
select o.id||'__'||d.id||'__'||t.tier,o.id,d.id,t.tier,true,
  case when o.id=d.id then case when t.tier='express' then 0 else 1 end
       when t.tier='express' then 1 else 2 end,
  case when o.id=d.id then case when t.tier='express' then 1 else 2 end
       when t.tier='express' then 2 else 5 end,
  false,'[PLACEHOLDER] Transit window pending JMS approval'
from public.cities o cross join public.cities d
cross join (values ('express'),('standard')) t(tier)
where o.country_code='NG' and d.country_code='NG' and (o.id<>d.id or o.id='calabar');
insert into public.routes(id,origin_city_id,destination_city_id,service_tier,is_active,
  transit_days_min,transit_days_max,requires_customs,notes)
select o.id||'__'||d.id||'__'||t.tier,o.id,d.id,t.tier,true,
  case when t.tier='air_express' then 1 else 3 end,
  case when t.tier='air_express' then 3 else 6 end,
  true,'[PLACEHOLDER] Transit window pending JMS approval'
from public.cities o cross join public.cities d
cross join (values ('air_express'),('road')) t(tier)
where (o.id='lagos' and d.id='accra') or (o.id='accra' and d.id='lagos');

insert into public.rate_cards(route_id,version,currency,basis,base_rate,per_unit_rate,
  route_rate_multiplier_bps,volumetric_divisor,fuel_surcharge_bps,
  customs_handling_fee,margin_bps,min_charge,effective_from,is_published,placeholder)
select r.id,1,c.currency,'weight',
  case when r.origin_city_id=r.destination_city_id then case when r.service_tier='express' then 150000 else 100000 end
       when r.requires_customs then case when r.service_tier='air_express' then
         case when c.currency='NGN' then 2500000 else 25000 end
         else case when c.currency='NGN' then 1500000 else 15000 end end
       else case when r.service_tier='express' then 350000 else 250000 end end,
  case when r.origin_city_id=r.destination_city_id then case when r.service_tier='express' then 20000 else 15000 end
       when r.requires_customs then case when r.service_tier='air_express' then
         case when c.currency='NGN' then 900000 else 9000 end
         else case when c.currency='NGN' then 350000 else 3500 end end
       else case when r.service_tier='express' then 80000 else 45000 end end,
  10000,case when r.service_tier in ('standard','road') then 4000 else 5000 end,
  case when r.requires_customs then 1200 else 500 end,
  case when r.requires_customs then case when c.currency='NGN' then 750000 else 7500 end else 0 end,
  case when r.requires_customs then 2000 else 1500 end,
  case when r.requires_customs then case when c.currency='NGN' then 3000000 else 30000 end
       when r.origin_city_id=r.destination_city_id then 200000 else 350000 end,
  now(),false,true
from public.routes r join public.cities origin_city on origin_city.id=r.origin_city_id
join public.countries c on c.code=origin_city.country_code;
