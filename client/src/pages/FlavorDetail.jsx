import React, { useCallback, useEffect } from 'react';
import { ArrowLeft, ArrowRight, Beaker, HelpCircle, Weight, Tag } from 'lucide-react';
import { apiClient } from '../lib/apiClient';
import { publicAsset } from '../lib/publicAsset';
import { useApi } from '../hooks/useApi';
import GlassCard from '../components/ui/GlassCard';
import Button from '../components/ui/Button';
import ErrorState from '../components/ui/ErrorState';
import { CardSkeleton } from '../components/ui/Skeleton';

function InfoTile({ icon: Icon, label, value }) {
  return (
    <div className="rounded-2xl bg-white/55 dark:bg-zinc-900/60 border border-white/60 dark:border-zinc-800/80 p-4 flex items-start gap-3">
      <div className="w-9 h-9 rounded-xl bg-accent-coral/10 text-accent-coral flex items-center justify-center shrink-0">
        <Icon size={17} />
      </div>
      <div className="min-w-0">
        <p className="text-[9px] uppercase tracking-widest font-extrabold text-ink-muted dark:text-zinc-500">
          {label}
        </p>
        <p className="text-sm font-extrabold text-ink dark:text-zinc-100 leading-snug break-words">
          {value || 'N/A'}
        </p>
      </div>
    </div>
  );
}

export function FlavorDetail({ flavorRef, onBack, onViewCocktail }) {
  const pubchemId = flavorRef?.pubchem_id;
  const name = flavorRef?.common_name || 'Unknown Compound';
  const weight = flavorRef?.molecular_weight;
  const profiles = flavorRef?.flavor_profile || [];

  const fetchCocktails = useCallback(() => {
    if (!pubchemId) return Promise.reject(new Error('No flavor selected.'));
    return apiClient.get(`/flavors/${pubchemId}/cocktails`, { params: { page: 1, page_size: 50 } });
  }, [pubchemId]);

  const fetchIngredients = useCallback(() => {
    if (!pubchemId) return Promise.reject(new Error('No flavor selected.'));
    return apiClient.get(`/flavors/${pubchemId}/ingredients`, { params: { page: 1, page_size: 50 } });
  }, [pubchemId]);

  const { data: cData, loading: cLoading, error: cError } = useApi(fetchCocktails);
  const { data: iData, loading: iLoading, error: iError } = useApi(fetchIngredients);

  const cocktails = Array.isArray(cData?.results) ? cData.results : (Array.isArray(cData) ? cData : []);
  const ingredients = Array.isArray(iData?.results) ? iData.results : (Array.isArray(iData) ? iData : []);

  if (!pubchemId) {
    return (
      <div className="w-full pt-24 pb-16 max-w-4xl mx-auto px-6 animate-fade-in">
        <ErrorState message="No flavor compound selected." />
        <div className="mt-6 flex justify-center">
          <Button variant="secondary" onClick={onBack}>
            <ArrowLeft size={16} />
            Back to Flavors
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full pt-16 animate-fade-in flex flex-col min-h-screen">
      {/* HERO SECTION */}
      <section className="relative min-h-[380px] flex items-end overflow-hidden">
        <div className="absolute inset-0 bg-white dark:bg-zinc-900 flex items-center justify-center p-8">
          <img
            src={publicAsset('/flavor_placeholder.jpg')}
            alt={name}
            className="h-full w-full object-cover opacity-30 dark:invert"
            onError={(e) => {
              e.target.src = publicAsset('/logo.png');
            }}
          />
        </div>
        <div className="absolute inset-0 bg-gradient-to-t from-zinc-100 via-zinc-100/80 to-transparent dark:from-zinc-950 dark:via-zinc-950/80" />

        <div className="relative max-w-6xl w-full mx-auto px-6 py-10 text-ink dark:text-white">
          <button
            type="button"
            onClick={onBack}
            className="mb-8 inline-flex items-center gap-2 text-xs font-bold uppercase tracking-widest text-zinc-500 hover:text-ink dark:text-zinc-400 dark:hover:text-white transition-colors"
          >
            <ArrowLeft size={15} />
            Back to Flavors
          </button>

          <div className="max-w-3xl space-y-3">
            <span className="text-[10px] uppercase tracking-widest font-extrabold text-accent-coral">
              Compound Profile
            </span>
            <h1 className="text-4xl md:text-6xl font-extrabold tracking-tight">
              {name}
            </h1>
            {profiles.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-4">
                {profiles.map((p, idx) => (
                  <span
                    key={idx}
                    className="text-[10px] font-bold px-3 py-1 rounded-md bg-zinc-200/50 dark:bg-zinc-800 text-zinc-700 dark:text-zinc-300 uppercase tracking-widest border border-zinc-300/50 dark:border-zinc-700/50 backdrop-blur-sm"
                  >
                    {p}
                  </span>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* DATA SECTION */}
      <div className="max-w-6xl w-full mx-auto px-6 py-12 flex flex-col gap-10">
        
        {/* Properties Grid */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          <InfoTile icon={Beaker} label="PubChem ID" value={pubchemId} />
          <InfoTile icon={Weight} label="Molecular Weight" value={`${weight} g/mol`} />
          <InfoTile icon={Tag} label="Profiles" value={profiles.length > 0 ? profiles.join(', ') : 'None'} />
        </div>

        {/* Two Column Layout for Cocktails and Ingredients */}
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
          
          {/* Associated Cocktails */}
          <GlassCard className="p-6 border border-white/50 dark:border-zinc-800/80 flex flex-col max-h-[500px]">
            <h2 className="text-xl font-extrabold text-ink dark:text-zinc-100 mb-5 flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-accent-coral/10 text-accent-coral flex items-center justify-center shrink-0">
                🍹
              </span>
              Associated Cocktails
            </h2>
            
            <div className="flex-1 overflow-y-auto pr-2 space-y-2">
              {cLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 opacity-60">
                  <span className="text-xs font-bold uppercase tracking-widest animate-pulse">Loading...</span>
                </div>
              ) : cError ? (
                <p className="text-xs text-red-500 py-4">{cError}</p>
              ) : cocktails.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center opacity-50">
                  <HelpCircle size={28} className="mb-2" />
                  <span className="text-xs font-bold uppercase tracking-widest">No cocktails found</span>
                </div>
              ) : (
                cocktails.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-white/45 dark:bg-zinc-900/60 border border-white/50 dark:border-zinc-800/70 group transition-all hover:bg-white dark:hover:bg-zinc-800"
                  >
                    <span className="text-sm font-bold text-ink dark:text-zinc-200 capitalize truncate">
                      {item.name || 'Unnamed cocktail'}
                    </span>
                    {onViewCocktail && item.id && (
                      <button
                        type="button"
                        onClick={() => onViewCocktail({ id: item.id, title: item.name })}
                        className="opacity-0 group-hover:opacity-100 p-1 px-3 rounded-lg bg-accent-coral/10 text-accent-coral text-[10px] font-bold uppercase tracking-widest transition-all hover:bg-accent-coral hover:text-white flex items-center gap-1 shrink-0"
                      >
                        View
                        <ArrowRight size={12} />
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          </GlassCard>

          {/* Associated Ingredients */}
          <GlassCard className="p-6 border border-white/50 dark:border-zinc-800/80 flex flex-col max-h-[500px]">
            <h2 className="text-xl font-extrabold text-ink dark:text-zinc-100 mb-5 flex items-center gap-2">
              <span className="w-8 h-8 rounded-full bg-accent-coral/10 text-accent-coral flex items-center justify-center shrink-0">
                🌿
              </span>
              Associated Ingredients
            </h2>
            
            <div className="flex-1 overflow-y-auto pr-2 space-y-2">
              {iLoading ? (
                <div className="flex flex-col items-center justify-center py-12 gap-3 opacity-60">
                  <span className="text-xs font-bold uppercase tracking-widest animate-pulse">Loading...</span>
                </div>
              ) : iError ? (
                <p className="text-xs text-red-500 py-4">{iError}</p>
              ) : ingredients.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-12 text-center opacity-50">
                  <HelpCircle size={28} className="mb-2" />
                  <span className="text-xs font-bold uppercase tracking-widest">No ingredients found</span>
                </div>
              ) : (
                ingredients.map((item, idx) => (
                  <div
                    key={item.id || idx}
                    className="flex items-center justify-between gap-4 px-4 py-3 rounded-xl bg-white/45 dark:bg-zinc-900/60 border border-white/50 dark:border-zinc-800/70"
                  >
                    <span className="text-sm font-bold text-ink dark:text-zinc-200 capitalize truncate">
                      {item.name || 'Unnamed ingredient'}
                    </span>
                  </div>
                ))
              )}
            </div>
          </GlassCard>

        </div>
      </div>
    </div>
  );
}

export default FlavorDetail;
