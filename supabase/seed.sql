-- Local/staging demo only. Zero stock prevents accidental commercial use.
insert into public.products(id,name,price,image,active) values
('fragrance-01','#01 Fragrance',3880,'images/select-product-img-1.png',true),
('fragrance-02','#02 Fragrance',3680,'images/select-product-img-2.png',true),
('fragrance-03','#03 Fragrance',4980,'images/select-product-img-3.png',true),
('fragrance-04','#04 Fragrance',2580,'images/select-product-img-4.png',true),
('fragrance-05','#05 Fragrance',3880,'images/select-product-img-5.png',true),
('fragrance-06','#06 Fragrance',3980,'images/select-product-img-6.png',true)
on conflict(id) do nothing;
insert into public.inventory(product_id,available) select id,0 from public.products on conflict do nothing;
