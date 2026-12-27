<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Http\Requests\SubmitLeaderboardRequest;
use App\Models\LeaderboardEntry;
use App\Services\LeaderboardValidationService;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class LeaderboardController extends Controller
{
    public function __construct(
        private readonly LeaderboardValidationService $validator
    ) {}

    public function health(): JsonResponse
    {
        return response()->json([
            'status' => 'ok',
            'service' => 'santas-delivery-nightmare-api',
            'version' => '1.0.0',
        ]);
    }

    public function index(Request $request): JsonResponse
    {
        $rawMode = (string) $request->query('mode', 'endless');
        $allowedModes = ['endless', 'daily', 'ch1_lv1', 'ch1_lv2', 'ch1_lv3', 'all'];
        $mode = in_array($rawMode, $allowedModes, true) ? $rawMode : 'endless';
        $limit = min(max((int) $request->query('limit', 20), 1), 50);

        $cacheKey = "sdn_lb:{$mode}:{$limit}";
        $rows = Cache::remember($cacheKey, 10, function () use ($mode, $limit) {
            $query = LeaderboardEntry::query();
            if ($mode !== 'all') {
                $query->where('mode', $mode);
            }

            return $query
                ->orderByDesc('score')
                ->orderByDesc('perfects')
                ->orderBy('created_at')
                ->limit($limit)
                ->get([
                    'id',
                    'callsign',
                    'mode',
                    'score',
                    'deliveries',
                    'perfects',
                    'max_combo',
                    'krampus_banishes',
                    'sleigh_id',
                    'created_at',
                ]);
        });

        return response()->json([
            'mode' => $mode,
            'data' => $rows,
        ]);
    }

    public function store(SubmitLeaderboardRequest $request): JsonResponse
    {
        $validated = $request->validated();

        $rejection = $this->validator->checkPlausibility($validated);
        if ($rejection !== null) {
            return response()->json(['message' => $rejection], 422);
        }

        $entry = LeaderboardEntry::create([
            'callsign' => $validated['callsign'],
            'mode' => $validated['mode'],
            'score' => $validated['score'],
            'duration_sec' => $validated['duration_sec'],
            'deliveries' => $validated['deliveries'],
            'perfects' => $validated['perfects'],
            'max_combo' => $validated['max_combo'],
            'krampus_banishes' => $validated['krampus_banishes'],
            'sleigh_id' => $validated['sleigh_id'],
            'client_version' => $validated['client_version'] ?? null,
            'ip_hash' => hash('sha256', (string) $request->ip().'|'.(string) config('app.key')),
        ]);

        // Clear common cache sizes for this mode and 'all'
        foreach ([$validated['mode'], 'all'] as $m) {
            foreach ([5, 10, 12, 20, 50] as $lim) {
                Cache::forget("sdn_lb:{$m}:{$lim}");
            }
        }
        Cache::forget('sdn_community_stats');

        $rank = LeaderboardEntry::query()
            ->where('mode', $entry->mode)
            ->where(function ($q) use ($entry): void {
                $q->where('score', '>', $entry->score)
                    ->orWhere(function ($q2) use ($entry): void {
                        $q2->where('score', $entry->score)
                            ->where('perfects', '>', $entry->perfects);
                    });
            })
            ->count() + 1;

        return response()->json([
            'status' => 'accepted',
            'id' => $entry->id,
            'rank' => $rank,
            'data' => $entry,
        ], 201);
    }

    public function stats(): JsonResponse
    {
        $stats = Cache::remember('sdn_community_stats', 15, function (): array {
            return [
                'total_runs' => LeaderboardEntry::count(),
                'total_deliveries' => (int) LeaderboardEntry::sum('deliveries'),
                'total_krampus_banishes' => (int) LeaderboardEntry::sum('krampus_banishes'),
                'top_endless_score' => (int) (LeaderboardEntry::where('mode', 'endless')->max('score') ?? 0),
            ];
        });

        return response()->json(['data' => $stats]);
    }
}
