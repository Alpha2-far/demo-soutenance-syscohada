-- Schema for SYSCOHADA Invoice Processing Prototype

-- Drop existing tables if they exist to allow clean reinstallations
drop table if exists public.ecritures cascade;
drop table if exists public.correspondances cascade;
drop table if exists public.plan_auxiliaire cascade;
drop table if exists public.factures cascade;

-- Table for factures
create table public.factures (
    id uuid default gen_random_uuid() primary key,
    nom_fichier text not null,
    url_stockage text not null,
    statut text not null default 'uploadé' check (statut in ('uploadé', 'pseudonymisé', 'imputé', 'terminé', 'erreur')),
    texte_brut text,
    texte_pseudonymise text,
    date_facture date,
    numero_facture text,
    erreur_message text,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Table de correspondance (Pseudonymisation)
create table public.correspondances (
    id uuid default gen_random_uuid() primary key,
    facture_id uuid references public.factures(id) on delete cascade not null,
    cle_pseudonyme text not null,
    valeur_reelle text not null,
    type_donnee text not null check (type_donnee in ('FOURNISSEUR', 'CLIENT', 'REF_FISCAL', 'ADRESSE', 'CONTACT')),
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Table pour le plan comptable auxiliaire du cabinet
create table public.plan_auxiliaire (
    id uuid default gen_random_uuid() primary key,
    nom_tiers text not null unique,
    num_compte text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Table des écritures comptables réelles (en lignes individuelles Débit/Crédit)
create table public.ecritures (
    id uuid default gen_random_uuid() primary key,
    facture_id uuid references public.factures(id) on delete cascade not null,
    compte text not null,
    libelle text not null,
    debit numeric(15, 2) not null default 0,
    credit numeric(15, 2) not null default 0,
    libelle_operation text not null,
    created_at timestamp with time zone default timezone('utc'::text, now()) not null
);

-- Données d'initialisation par défaut pour le plan comptable auxiliaire
insert into public.plan_auxiliaire (nom_tiers, num_compte) values
('MTN BENIN SA', '4011111132'),
('SBEE', '40111444'),
('SONEB', '40111555'),
('CANAL+ BENIN', '40111666'),
('ISOCEL TELECOM', '40111777'),
('ESM COTONOU', '41111001'),
('ON AGENCY', '41111002')
on conflict (nom_tiers) do update set num_compte = excluded.num_compte;
