-- Sobra do mês anterior (saldo que passa de um mês para o outro).
--
-- A casa informa uma vez quanto dinheiro sobrou antes de começar a usar o app
-- (`opening_balance`) e a partir de qual mês contar (`opening_month`). O app
-- calcula o resto: a sobra de cada mês = sobra anterior + salários − contas.
--
-- Idempotente: pode rodar mais de uma vez.

alter table public.household_finance_settings
  add column if not exists opening_balance numeric(12, 2) not null default 0,
  add column if not exists opening_month date;

comment on column public.household_finance_settings.opening_balance is
  'Dinheiro que já tinha sobrado antes de opening_month.';
comment on column public.household_finance_settings.opening_month is
  'Primeiro dia do mês a partir do qual a sobra é acumulada.';
