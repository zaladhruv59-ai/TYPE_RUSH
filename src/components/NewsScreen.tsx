import React, { useEffect, useState } from 'react';
import { ArrowLeft, RefreshCw, Play, Keyboard, ExternalLink } from 'lucide-react';
import type { NewsCategory, TypingChallenge } from '../types/game';
import { NEWS_CATEGORIES } from '../data/paragraphs';
import { fetchNewsByCategory } from '../services/api';

interface NewsScreenProps {
  onRaceWithChallenge: (challenge: TypingChallenge) => void;
  onPracticeWithChallenge: (challenge: TypingChallenge) => void;
  onBack: () => void;
}

function isSafeExternalUrl(raw?: string): raw is string {
  if (!raw) return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === 'https:' || parsed.protocol === 'http:';
  } catch {
    return false;
  }
}

export const NewsScreen: React.FC<NewsScreenProps> = ({
  onRaceWithChallenge,
  onPracticeWithChallenge,
  onBack,
}) => {
  const [selectedCategory, setSelectedCategory] = useState<NewsCategory>('World News');
  const [articles, setArticles] = useState<TypingChallenge[]>([]);
  const [isLiveFeed, setIsLiveFeed] = useState(false);
  const [loading, setLoading] = useState(true);

  const loadCategory = async (category: NewsCategory) => {
    setLoading(true);
    const res = await fetchNewsByCategory(category);
    setArticles(res.items);
    setIsLiveFeed(res.isLive);
    setLoading(false);
  };

  useEffect(() => {
    loadCategory(selectedCategory);
  }, [selectedCategory]);

  return (
    <div className="fixed inset-0 z-10 bg-[#17191D]/96 overflow-y-auto p-4 md:p-8">
      <div className="max-w-6xl mx-auto space-y-6">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={onBack}
              className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer"
            >
              <ArrowLeft className="w-4 h-4" />
              <span>Home</span>
            </button>
            <div>
              <h1 className="font-display font-bold text-3xl text-white leading-none">
                NEWS CHALLENGES
              </h1>
              <p className="text-xs text-[#A5A9B0] mt-1">
                {isLiveFeed
                  ? 'Live syndicated RSS headlines attributed to source publishers'
                  : 'Offline cached news archive (live RSS provider unavailable)'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => loadCategory(selectedCategory)}
            disabled={loading}
            className="h-10 px-4 rounded-md bg-[#24272C] hover:bg-[#2F343D] border border-[#343942] text-sm font-medium text-white inline-flex items-center gap-2 cursor-pointer disabled:opacity-50"
          >
            <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            <span>Refresh Feed</span>
          </button>
        </div>

        {/* Category Filter Tabs */}
        <div className="flex flex-wrap items-center gap-1.5 bg-[#24272C] border border-[#323740] rounded-md p-1.5">
          {NEWS_CATEGORIES.map((category) => (
            <button
              key={category}
              type="button"
              onClick={() => setSelectedCategory(category)}
              className={`h-9 px-3.5 rounded text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                selectedCategory === category
                  ? 'bg-[#FF6B2C] text-white'
                  : 'text-[#A5A9B0] hover:text-white hover:bg-[#17191D]'
              }`}
            >
              {category}
            </button>
          ))}
        </div>

        {/* Articles Grid */}
        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {[1, 2, 3, 4].map((n) => (
              <div
                key={n}
                className="h-48 bg-[#24272C] border border-[#323740] rounded-md p-5 animate-pulse"
              />
            ))}
          </div>
        ) : articles.length === 0 ? (
          <div className="bg-[#24272C] border border-[#323740] rounded-md p-8 text-center text-[#A5A9B0]">
            No challenges available for this category right now.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {articles.map((article) => (
              <article
                key={article.id}
                className="bg-[#24272C] border border-[#323740] rounded-md p-5 flex flex-col justify-between gap-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs text-[#A5A9B0]">
                    <span>
                      {article.source} · {article.publishedAt}
                    </span>
                    <span className={article.isLiveNews ? 'text-[#35B779] font-medium' : 'text-[#A5A9B0]'}>
                      {article.isLiveNews ? 'Live RSS' : 'Cached Archive'}
                    </span>
                  </div>
                  <h2 className="text-lg font-semibold text-white leading-snug">
                    {article.title}
                  </h2>
                  <p className="text-sm text-[#A5A9B0] leading-relaxed line-clamp-3">
                    {article.text}
                  </p>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t border-[#323740]">
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onRaceWithChallenge(article)}
                      className="h-9 px-4 rounded bg-[#FF6B2C] hover:bg-[#ff7d46] text-xs font-semibold text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Play className="w-3.5 h-3.5 fill-current" />
                      <span>Race Article</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onPracticeWithChallenge(article)}
                      className="h-9 px-3.5 rounded bg-[#17191D] hover:bg-[#2F343D] border border-[#3A404A] text-xs font-medium text-white inline-flex items-center gap-1.5 cursor-pointer"
                    >
                      <Keyboard className="w-3.5 h-3.5 text-[#FF6B2C]" />
                      <span>Practice</span>
                    </button>
                  </div>

                  {isSafeExternalUrl(article.url) && (
                    <a
                      href={article.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-xs text-[#A5A9B0] hover:text-white inline-flex items-center gap-1"
                    >
                      <span>Source</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </article>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};
