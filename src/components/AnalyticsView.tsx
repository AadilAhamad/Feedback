import { useMemo } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import {
  CATEGORY_LABELS,
  FEEDBACK_CATEGORIES,
  SENTIMENT_LABELS,
  type FeedbackRecord,
} from '../types/feedback';

interface AnalyticsViewProps {
  items: FeedbackRecord[];
  isLoading: boolean;
  onWriteClick: () => void;
}

const SENTIMENT_COLORS = {
  positive: '#16A34A',
  neutral: '#64748B',
  negative: '#DC2626',
};

const STATUS_COLORS = {
  resolved: '#0F766E',
  pending: '#D97706',
};

export function AnalyticsView({ items, isLoading, onWriteClick }: AnalyticsViewProps) {
  const analytics = useMemo(() => {
    const sentimentCounts = { positive: 0, negative: 0, neutral: 0 };
    const categoryCounts: Record<string, number> = {};
    for (const cat of FEEDBACK_CATEGORIES) categoryCounts[cat] = 0;

    let resolvedCount = 0;
    let pendingCount = 0;
    let urgentCount = 0;
    let totalUpvotes = 0;

    for (const item of items) {
      sentimentCounts[item.sentiment] += 1;
      categoryCounts[item.category] = (categoryCounts[item.category] ?? 0) + 1;
      if (item.status === 'resolved') {
        resolvedCount += 1;
      } else {
        pendingCount += 1;
      }
      if (item.priority === 'high' || item.priority === 'emergency') {
        urgentCount += 1;
      }
      totalUpvotes += item.upvotes;
    }

    const sentimentData = (['positive', 'negative', 'neutral'] as const).map((key) => ({
      name: SENTIMENT_LABELS[key],
      value: sentimentCounts[key],
      color: SENTIMENT_COLORS[key],
    }));

    const categoryData = FEEDBACK_CATEGORIES.map((category) => ({
      category,
      name: CATEGORY_LABELS[category],
      count: categoryCounts[category] ?? 0,
    })).sort((a, b) => b.count - a.count);

    const statusData = [
      { name: 'Resolved', value: resolvedCount, color: STATUS_COLORS.resolved },
      { name: 'Pending', value: pendingCount, color: STATUS_COLORS.pending },
    ];

    const topProblem = categoryData.find((entry) => entry.count > 0)?.name ?? 'None yet';

    return {
      total: items.length,
      sentimentCounts,
      sentimentData,
      categoryData,
      statusData,
      resolvedCount,
      pendingCount,
      urgentCount,
      totalUpvotes,
      topProblem,
    };
  }, [items]);

  if (isLoading) {
    return (
      <div className="space-y-6">
        <div className="h-8 w-56 bg-slate-200 rounded animate-pulse" />
        <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
          {[0, 1, 2, 3].map((idx) => (
            <div key={idx} className="h-24 bg-white border border-slate-200 rounded-xl animate-pulse" />
          ))}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-8">
      <div>
        <h1 className="font-display text-3xl font-semibold tracking-tight text-slate-900 mb-2">
          Live analytics
        </h1>
        <p className="text-[15px] text-slate-600">
          Real-time summary of anonymous submissions, sentiment balance, top categories, and
          resolution progress.
        </p>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Total feedback</p>
          <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {analytics.total}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {analytics.totalUpvotes} community upvotes
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Positive vs negative</p>
          <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {analytics.sentimentCounts.positive} / {analytics.sentimentCounts.negative}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {analytics.sentimentCounts.neutral} neutral
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Most reported</p>
          <p className="font-display text-2xl font-semibold text-slate-900 truncate">
            {analytics.topProblem}
          </p>
          <p className="text-xs text-slate-500 mt-1.5 font-mono tabular-nums">
            {analytics.urgentCount} high priority / urgent
          </p>
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <p className="text-xs font-medium text-slate-500 mb-2">Resolved vs pending</p>
          <p className="font-display text-3xl font-semibold text-slate-900 tabular-nums">
            {analytics.resolvedCount} / {analytics.pendingCount}
          </p>
          <p className="text-xs text-slate-500 mt-1 font-mono tabular-nums">
            {analytics.total > 0
              ? `${Math.round((analytics.resolvedCount / analytics.total) * 100)}% resolved`
              : '0% resolved'}
          </p>
        </div>
      </div>

      {analytics.total === 0 ? (
        <div className="bg-white border border-slate-200 rounded-xl p-10 text-center">
          <p className="text-sm text-slate-600 mb-4">
            Submit feedback on the board to populate live sentiment, category, and status charts.
          </p>
          <button
            type="button"
            onClick={onWriteClick}
            className="px-4 py-2 text-sm font-medium text-white bg-teal-700 hover:bg-teal-800 rounded-lg cursor-pointer"
          >
            Write first feedback
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          {/* Most Reported Problems / Categories */}
          <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl p-6">
            <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
              Most reported categories
            </h2>
            <p className="text-xs text-slate-500 mb-6">
              Automatically grouped into Academics, Infrastructure, Faculty, Canteen, Transport,
              and Other.
            </p>
            <div className="h-64 w-full">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={analytics.categoryData} margin={{ top: 4, right: 12, left: -16, bottom: 4 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" vertical={false} />
                  <XAxis
                    dataKey="name"
                    tick={{ fontSize: 12, fill: '#475569' }}
                    axisLine={{ stroke: '#E2E8F0' }}
                    tickLine={false}
                  />
                  <YAxis
                    allowDecimals={false}
                    tick={{ fontSize: 12, fill: '#64748B' }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: '#FFFFFF',
                      border: '1px solid #E2E8F0',
                      borderRadius: '8px',
                      fontSize: '12px',
                    }}
                  />
                  <Bar dataKey="count" name="Reports" fill="#0F766E" radius={[6, 6, 0, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </div>

          {/* Sentiment & Status Breakdown */}
          <div className="lg:col-span-5 grid grid-cols-1 gap-6">
            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
                Sentiment breakdown
              </h2>
              <p className="text-xs text-slate-500 mb-4">AI polarity across submitted messages.</p>
              <div className="flex items-center gap-4">
                <div className="h-36 w-36 shrink-0">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={analytics.sentimentData}
                        dataKey="value"
                        nameKey="name"
                        innerRadius={38}
                        outerRadius={60}
                        paddingAngle={2}
                      >
                        {analytics.sentimentData.map((entry) => (
                          <Cell key={entry.name} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <ul className="space-y-2 text-sm flex-1 min-w-0">
                  {analytics.sentimentData.map((entry) => (
                    <li key={entry.name} className="flex items-center justify-between gap-2">
                      <span className="flex items-center gap-2 text-slate-700">
                        <span
                          className="w-2.5 h-2.5 rounded-sm shrink-0"
                          style={{ backgroundColor: entry.color }}
                          aria-hidden="true"
                        />
                        {entry.name}
                      </span>
                      <span className="font-mono text-slate-900 font-medium tabular-nums">
                        {entry.value}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="bg-white border border-slate-200 rounded-xl p-6">
              <h2 className="font-display text-lg font-semibold text-slate-900 mb-1">
                Resolution progress
              </h2>
              <p className="text-xs text-slate-500 mb-4">
                Resolved messages compared with pending items.
              </p>
              <div className="space-y-3">
                {analytics.statusData.map((entry) => {
                  const pct =
                    analytics.total > 0 ? Math.round((entry.value / analytics.total) * 100) : 0;
                  return (
                    <div key={entry.name}>
                      <div className="flex items-center justify-between text-xs mb-1">
                        <span className="font-medium text-slate-700">{entry.name}</span>
                        <span className="font-mono text-slate-600 tabular-nums">
                          {entry.value} ({pct}%)
                        </span>
                      </div>
                      <div className="h-2 rounded-full bg-slate-100 overflow-hidden">
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${pct}%`, backgroundColor: entry.color }}
                        />
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
