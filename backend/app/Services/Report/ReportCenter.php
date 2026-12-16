<?php

namespace App\Services\Report;

use Carbon\Carbon;
use Illuminate\Support\Facades\DB;

/**
 * Server-driven reports for the admin "Reports" section.
 *
 * Every report returns the same envelope so one screen can render all of them:
 *   summary  – headline numbers (cards)
 *   charts   – 0..n charts (bar / line / pie)
 *   columns  – table columns
 *   rows     – table rows
 */
class ReportCenter
{
    private const ROW_LIMIT = 5000;

    /* ─────────────────────────────────────────────────────────────────────
     |  Catalog
     ───────────────────────────────────────────────────────────────────── */

    private function dateFilters(string $fromLabel = 'From', string $toLabel = 'To'): array
    {
        return [
            ['key' => 'from', 'type' => 'date', 'label' => $fromLabel],
            ['key' => 'to', 'type' => 'date', 'label' => $toLabel],
        ];
    }

    private function select(string $key, string $label, ?string $source = null, array $options = []): array
    {
        return array_filter([
            'key' => $key,
            'type' => 'select',
            'label' => $label,
            'source' => $source,
            'options' => $options ?: null,
        ], fn ($v) => $v !== null);
    }

    private function defs(): array
    {
        $status = fn (array $values) => array_map(fn ($v) => ['value' => $v, 'label' => ucfirst(str_replace('_', ' ', $v))], $values);

        return [
            // ── Finance ──────────────────────────────────────────────
            'revenue' => ['group' => 'Finance', 'title' => 'Revenue', 'description' => 'Income received over time, by category',
                'filters' => [...$this->dateFilters(), $this->select('category', 'Category', 'categories')]],
            'profit-loss' => ['group' => 'Finance', 'title' => 'Profit & Loss', 'description' => 'Income against expenses and refunds, month by month',
                'filters' => $this->dateFilters()],
            'yearly-revenue' => ['group' => 'Finance', 'title' => 'Yearly Revenue', 'description' => 'Monthly income for one year',
                'filters' => [$this->select('year', 'Year', 'years')]],
            'course-revenue' => ['group' => 'Finance', 'title' => 'Course Revenue', 'description' => 'Fees billed and collected for each course',
                'filters' => [...$this->dateFilters('Admitted from', 'Admitted to'), $this->select('course_id', 'Course', 'courses')]],
            'collections' => ['group' => 'Finance', 'title' => 'Fee Collections', 'description' => 'Every admission payment received',
                'filters' => [...$this->dateFilters(), $this->select('course_id', 'Course', 'courses'),
                    $this->select('payment_method', 'Method', null, $status(['cash', 'upi', 'card', 'bank_transfer', 'cheque', 'online']))]],
            'teacher-payments' => ['group' => 'Finance', 'title' => 'Teacher Payments', 'description' => 'Salary paid to teachers',
                'filters' => [...$this->dateFilters(), $this->select('teacher_id', 'Teacher', 'teachers'),
                    $this->select('status', 'Status', null, $status(['pending', 'released']))]],
            'staff-salary' => ['group' => 'Finance', 'title' => 'Staff Salary', 'description' => 'Salary paid to staff',
                'filters' => [...$this->dateFilters(), $this->select('staff_id', 'Staff', 'staff'),
                    $this->select('status', 'Status', null, $status(['pending', 'released']))]],
            'pending-payouts' => ['group' => 'Finance', 'title' => 'Pending Payouts', 'description' => 'Teacher and staff payments not yet released',
                'filters' => [$this->select('kind', 'Type', null, $status(['teacher', 'staff']))]],
            'coupon-usage' => ['group' => 'Finance', 'title' => 'Coupon Usage', 'description' => 'Discounts given through coupons',
                'filters' => $this->dateFilters()],

            // ── Admissions ───────────────────────────────────────────
            'admissions' => ['group' => 'Admissions', 'title' => 'Admissions', 'description' => 'New admissions by course and status',
                'filters' => [...$this->dateFilters('Admitted from', 'Admitted to'), $this->select('course_id', 'Course', 'courses'),
                    $this->select('status', 'Status', null, $status(['active', 'expired', 'completed', 'cancelled']))]],
            'expiring-admissions' => ['group' => 'Admissions', 'title' => 'Expiring Admissions', 'description' => 'Active admissions about to expire',
                'filters' => [$this->select('days', 'Expiring within', null, [
                    ['value' => '7', 'label' => '7 days'], ['value' => '15', 'label' => '15 days'],
                    ['value' => '30', 'label' => '30 days'], ['value' => '60', 'label' => '60 days'],
                ]), $this->select('course_id', 'Course', 'courses')]],
            'renewals' => ['group' => 'Admissions', 'title' => 'Renewals', 'description' => 'Renewal records and their payment status',
                'filters' => [...$this->dateFilters('Renewal from', 'Renewal to'), $this->select('course_id', 'Course', 'courses'),
                    $this->select('status', 'Status', null, $status(['pending', 'paid', 'expired']))]],
            'outstanding-renewals' => ['group' => 'Admissions', 'title' => 'Outstanding Renewals', 'description' => 'Renewals unpaid after the course expired',
                'filters' => [$this->select('course_id', 'Course', 'courses')]],

            // ── Attendance ───────────────────────────────────────────
            'student-attendance' => ['group' => 'Attendance', 'title' => 'Student Attendance', 'description' => 'Attendance percentage by course',
                'filters' => [...$this->dateFilters(), $this->select('course_id', 'Course', 'courses')]],
            'low-attendance' => ['group' => 'Attendance', 'title' => 'Low Attendance Students', 'description' => 'Students below an attendance threshold',
                'filters' => [...$this->dateFilters(), $this->select('course_id', 'Course', 'courses'),
                    $this->select('threshold', 'Below', null, [
                        ['value' => '50', 'label' => '50%'], ['value' => '60', 'label' => '60%'],
                        ['value' => '75', 'label' => '75%'], ['value' => '85', 'label' => '85%'],
                    ])]],
            'teacher-attendance' => ['group' => 'Attendance', 'title' => 'Teacher Attendance', 'description' => 'Attendance by teacher',
                'filters' => [...$this->dateFilters(), $this->select('teacher_id', 'Teacher', 'teachers'), $this->select('course_id', 'Course', 'courses')]],
            'staff-attendance' => ['group' => 'Attendance', 'title' => 'Staff Attendance', 'description' => 'Attendance by staff member',
                'filters' => [...$this->dateFilters(), $this->select('staff_id', 'Staff', 'staff')]],
            'daily-absentees' => ['group' => 'Attendance', 'title' => 'Daily Absentees', 'description' => 'Who was absent on a given day',
                'filters' => [['key' => 'date', 'type' => 'date', 'label' => 'Date'],
                    $this->select('role', 'Who', null, $status(['student', 'teacher', 'staff']))]],

            // ── Academics & people ───────────────────────────────────
            'class-report' => ['group' => 'Academics', 'title' => 'Classes', 'description' => 'Scheduled, completed and cancelled classes',
                'filters' => [...$this->dateFilters(), $this->select('course_id', 'Course', 'courses'), $this->select('teacher_id', 'Teacher', 'teachers'),
                    $this->select('status', 'Status', null, $status(['scheduled', 'completed', 'cancelled']))]],
            'teacher-workload' => ['group' => 'Academics', 'title' => 'Teacher Workload', 'description' => 'Classes taken and teaching hours per teacher',
                'filters' => [...$this->dateFilters(), $this->select('teacher_id', 'Teacher', 'teachers')]],
            'registrations' => ['group' => 'Academics', 'title' => 'New Registrations', 'description' => 'Students, teachers and staff who joined',
                'filters' => [...$this->dateFilters('Joined from', 'Joined to'),
                    $this->select('role', 'Role', null, $status(['student', 'teacher', 'staff', 'admin']))]],
        ];
    }

    public function catalog(): array
    {
        $out = [];
        foreach ($this->defs() as $key => $d) {
            $out[] = ['key' => $key] + $d;
        }

        return $out;
    }

    public function options(): array
    {
        $users = fn (string $type) => DB::table('users')->whereNull('deleted_at')->where('acc_type', $type)
            ->orderBy('name')->get(['id', 'name'])
            ->map(fn ($u) => ['value' => (string) $u->id, 'label' => $u->name])->all();

        return [
            'courses' => DB::table('courses')->whereNull('deleted_at')->orderBy('name')->get(['id', 'name', 'code'])
                ->map(fn ($c) => ['value' => (string) $c->id, 'label' => $c->name . ($c->code ? " ({$c->code})" : '')])->all(),
            'teachers' => $users('teacher'),
            'staff' => $users('staff'),
            'categories' => DB::table('transactions')->whereNull('deleted_at')->distinct()->orderBy('category')->pluck('category')
                ->map(fn ($c) => ['value' => $c, 'label' => ucfirst(str_replace('_', ' ', $c))])->all(),
            'years' => collect(range(now()->year, now()->year - 5))
                ->map(fn ($y) => ['value' => (string) $y, 'label' => (string) $y])->all(),
        ];
    }

    /* ─────────────────────────────────────────────────────────────────────
     |  Runner
     ───────────────────────────────────────────────────────────────────── */

    public function run(string $key, array $f): ?array
    {
        $defs = $this->defs();
        if (!isset($defs[$key])) {
            return null;
        }

        $method = 'report' . str_replace(' ', '', ucwords(str_replace('-', ' ', $key)));
        [$from, $to] = $this->range($f);

        $result = $this->$method($f, $from, $to);

        return [
            'key' => $key,
            'title' => $defs[$key]['title'],
            'group' => $defs[$key]['group'],
            'generated_at' => now()->toDateTimeString(),
            'filters' => ['from' => $from, 'to' => $to] + array_filter($f, fn ($v) => $v !== null && $v !== ''),
        ] + $result;
    }

    /* ── helpers ──────────────────────────────────────────────────────── */

    private function range(array $f): array
    {
        $to = !empty($f['to']) ? Carbon::parse($f['to']) : now();
        $from = !empty($f['from']) ? Carbon::parse($f['from']) : $to->copy()->subDays(29);

        return [$from->toDateString(), $to->toDateString()];
    }

    /** SQL expression that groups a date column by day (short ranges) or month (long ranges) */
    private function bucket(string $col, string $from, string $to): array
    {
        $monthly = Carbon::parse($from)->diffInDays(Carbon::parse($to)) > 62;

        return [$monthly ? "DATE_FORMAT($col, '%Y-%m')" : "DATE($col)", $monthly];
    }

    private function has(array $f, string $k): bool
    {
        return isset($f[$k]) && $f[$k] !== '';
    }

    private function out(array $summary, array $charts, array $columns, $rows, array $extra = []): array
    {
        return [
            'summary' => $summary,
            'charts' => array_values(array_filter($charts)),
            'columns' => $columns,
            'rows' => collect($rows)->map(fn ($r) => (array) $r)->values()->all(),
        ] + $extra;
    }

    private function card(string $label, $value, string $format = 'number', ?string $hint = null): array
    {
        return ['label' => $label, 'value' => $value, 'format' => $format, 'hint' => $hint];
    }

    private function col(string $key, string $label, string $format = 'text', string $align = 'left'): array
    {
        return ['key' => $key, 'label' => $label, 'format' => $format, 'align' => $format === 'text' || $format === 'date' || $format === 'status' ? $align : 'right'];
    }

    private function chart(string $type, string $title, string $xKey, array $series, $data): array
    {
        return ['type' => $type, 'title' => $title, 'xKey' => $xKey, 'series' => $series, 'data' => collect($data)->map(fn ($r) => (array) $r)->values()->all()];
    }

    private function pct($part, $whole): float
    {
        return $whole > 0 ? round($part / $whole * 100, 1) : 0.0;
    }

    /* ─────────────────────────────────────────────────────────────────────
     |  Finance
     ───────────────────────────────────────────────────────────────────── */

    private function reportRevenue(array $f, string $from, string $to): array
    {
        $q = DB::table('transactions')->whereNull('deleted_at')->where('type', 'income')
            ->whereRaw('DATE(transaction_date) BETWEEN ? AND ?', [$from, $to])
            ->when($this->has($f, 'category'), fn ($q) => $q->where('category', $f['category']));

        [$expr] = $this->bucket('transaction_date', $from, $to);

        $series = (clone $q)->selectRaw("$expr as label, SUM(amount) as total")->groupBy('label')->orderBy('label')->get();
        $byCategory = (clone $q)->selectRaw('category as label, SUM(amount) as total')->groupBy('category')->orderByDesc('total')->get()
            ->map(fn ($r) => ['label' => ucfirst(str_replace('_', ' ', $r->label)), 'total' => (float) $r->total]);
        $rows = (clone $q)->orderByDesc('transaction_date')->limit(self::ROW_LIMIT)
            ->get(['transaction_date as date', 'category', 'description', 'payment_method as method', 'transaction_no', 'amount']);

        $total = (float) $rows->sum('amount');
        $all = (float) (clone $q)->sum('amount');
        $count = (clone $q)->count();
        $best = $series->sortByDesc('total')->first();

        return $this->out(
            [
                $this->card('Total income', $all, 'money'),
                $this->card('Transactions', $count),
                $this->card('Average per transaction', $count ? round($all / $count, 2) : 0, 'money'),
                $this->card('Best period', $best ? (float) $best->total : 0, 'money', $best->label ?? null),
            ],
            [
                $this->chart('line', 'Income over time', 'label', [['key' => 'total', 'label' => 'Income']], $series->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total])),
                $this->chart('pie', 'Income by category', 'label', [['key' => 'total', 'label' => 'Income']], $byCategory),
            ],
            [
                $this->col('date', 'Date', 'date'), $this->col('category', 'Category'), $this->col('description', 'Description'),
                $this->col('method', 'Method'), $this->col('transaction_no', 'Transaction no'), $this->col('amount', 'Amount', 'money'),
            ],
            $rows
        );
    }

    private function reportProfitLoss(array $f, string $from, string $to): array
    {
        $data = DB::table('transactions')->whereNull('deleted_at')
            ->whereRaw('DATE(transaction_date) BETWEEN ? AND ?', [$from, $to])
            ->selectRaw("DATE_FORMAT(transaction_date, '%Y-%m') as month,
                SUM(CASE WHEN type='income' THEN amount ELSE 0 END) as income,
                SUM(CASE WHEN type='expense' THEN amount ELSE 0 END) as expense,
                SUM(CASE WHEN type='refund' THEN amount ELSE 0 END) as refund")
            ->groupBy('month')->orderBy('month')->get()
            ->map(fn ($r) => [
                'month' => $r->month, 'income' => (float) $r->income, 'expense' => (float) $r->expense, 'refund' => (float) $r->refund,
                'profit' => (float) $r->income - (float) $r->expense - (float) $r->refund,
            ]);

        $income = $data->sum('income');
        $expense = $data->sum('expense');
        $refund = $data->sum('refund');

        return $this->out(
            [
                $this->card('Income', $income, 'money'),
                $this->card('Expenses', $expense, 'money'),
                $this->card('Refunds', $refund, 'money'),
                $this->card('Net profit', $income - $expense - $refund, 'money', $income > 0 ? $this->pct($income - $expense - $refund, $income) . '% margin' : null),
            ],
            [
                $this->chart('bar', 'Income vs expenses', 'month', [['key' => 'income', 'label' => 'Income'], ['key' => 'expense', 'label' => 'Expenses'], ['key' => 'profit', 'label' => 'Profit']], $data),
            ],
            [$this->col('month', 'Month'), $this->col('income', 'Income', 'money'), $this->col('expense', 'Expenses', 'money'), $this->col('refund', 'Refunds', 'money'), $this->col('profit', 'Profit', 'money')],
            $data
        );
    }

    private function reportYearlyRevenue(array $f, string $from, string $to): array
    {
        $year = (int) ($f['year'] ?? now()->year);

        $byMonth = DB::table('transactions')->whereNull('deleted_at')->where('type', 'income')->whereYear('transaction_date', $year)
            ->selectRaw('MONTH(transaction_date) as m, SUM(amount) as total, COUNT(*) as cnt')->groupBy('m')->get()->keyBy('m');

        $rows = collect(range(1, 12))->map(fn ($m) => [
            'month' => Carbon::create($year, $m, 1)->format('M Y'),
            'transactions' => (int) ($byMonth[$m]->cnt ?? 0),
            'total' => (float) ($byMonth[$m]->total ?? 0),
        ]);

        $total = $rows->sum('total');
        $best = $rows->sortByDesc('total')->first();

        return $this->out(
            [
                $this->card("Revenue $year", $total, 'money'),
                $this->card('Monthly average', round($total / 12, 2), 'money'),
                $this->card('Best month', $best['total'], 'money', $best['total'] > 0 ? $best['month'] : null),
                $this->card('Transactions', $rows->sum('transactions')),
            ],
            [$this->chart('bar', "Income by month, $year", 'month', [['key' => 'total', 'label' => 'Income']], $rows)],
            [$this->col('month', 'Month'), $this->col('transactions', 'Transactions', 'number'), $this->col('total', 'Income', 'money')],
            $rows
        );
    }

    private function reportCourseRevenue(array $f, string $from, string $to): array
    {
        $base = fn () => DB::table('admissions as a')->join('courses as c', 'c.id', '=', 'a.course_id')->whereNull('a.deleted_at')
            ->whereBetween('a.admission_date', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('a.course_id', $f['course_id']));

        $billed = $base()->selectRaw('c.id as course_id, c.name, c.code, COUNT(a.id) as admissions, SUM(a.net_fee) as billed')
            ->groupBy('c.id', 'c.name', 'c.code')->get();

        $collected = DB::table('admission_payments as p')->join('admissions as a', 'a.id', '=', 'p.admission_id')
            ->whereNull('p.deleted_at')->whereNull('a.deleted_at')->whereBetween('a.admission_date', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('a.course_id', $f['course_id']))
            ->selectRaw('a.course_id, SUM(p.amount) as collected')->groupBy('a.course_id')->pluck('collected', 'course_id');

        $rows = $billed->map(function ($r) use ($collected) {
            $c = (float) ($collected[$r->course_id] ?? 0);

            return [
                'name' => $r->name, 'code' => $r->code, 'admissions' => (int) $r->admissions,
                'billed' => (float) $r->billed, 'collected' => $c, 'outstanding' => max(0, (float) $r->billed - $c),
                'rate' => $this->pct($c, (float) $r->billed),
            ];
        })->sortByDesc('billed')->values();

        return $this->out(
            [
                $this->card('Fees billed', $rows->sum('billed'), 'money'),
                $this->card('Collected', $rows->sum('collected'), 'money'),
                $this->card('Outstanding', $rows->sum('outstanding'), 'money'),
                $this->card('Collection rate', $this->pct($rows->sum('collected'), $rows->sum('billed')), 'percent'),
            ],
            [$this->chart('bar', 'Billed vs collected by course', 'name', [['key' => 'billed', 'label' => 'Billed'], ['key' => 'collected', 'label' => 'Collected']], $rows->take(12))],
            [$this->col('name', 'Course'), $this->col('code', 'Code'), $this->col('admissions', 'Admissions', 'number'), $this->col('billed', 'Billed', 'money'),
                $this->col('collected', 'Collected', 'money'), $this->col('outstanding', 'Outstanding', 'money'), $this->col('rate', 'Collected %', 'percent')],
            $rows
        );
    }

    private function reportCollections(array $f, string $from, string $to): array
    {
        $q = DB::table('admission_payments as p')->join('users as s', 's.id', '=', 'p.student_id')->join('courses as c', 'c.id', '=', 'p.course_id')
            ->whereNull('p.deleted_at')->whereRaw('DATE(p.paid_at) BETWEEN ? AND ?', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('p.course_id', $f['course_id']))
            ->when($this->has($f, 'payment_method'), fn ($q) => $q->where('p.payment_method', $f['payment_method']));

        [$expr] = $this->bucket('p.paid_at', $from, $to);

        $series = (clone $q)->selectRaw("$expr as label, SUM(p.amount) as total")->groupBy('label')->orderBy('label')->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total]);
        $byMethod = (clone $q)->selectRaw('p.payment_method as label, SUM(p.amount) as total')->groupBy('p.payment_method')->get()
            ->map(fn ($r) => ['label' => ucfirst(str_replace('_', ' ', (string) $r->label)), 'total' => (float) $r->total]);
        $rows = (clone $q)->orderByDesc('p.paid_at')->limit(self::ROW_LIMIT)
            ->get(['p.paid_at as date', 's.name as student', 's.phone', 'c.name as course', 'p.payment_method as method', 'p.transaction_no', 'p.amount']);

        $total = (float) (clone $q)->sum('p.amount');
        $count = (clone $q)->count();

        return $this->out(
            [
                $this->card('Collected', $total, 'money'),
                $this->card('Payments', $count),
                $this->card('Average payment', $count ? round($total / $count, 2) : 0, 'money'),
                $this->card('Students paid', (clone $q)->distinct('p.student_id')->count('p.student_id')),
            ],
            [
                $this->chart('line', 'Collections over time', 'label', [['key' => 'total', 'label' => 'Collected']], $series),
                $this->chart('pie', 'By payment method', 'label', [['key' => 'total', 'label' => 'Collected']], $byMethod),
            ],
            [$this->col('date', 'Paid on', 'date'), $this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'),
                $this->col('method', 'Method'), $this->col('transaction_no', 'Transaction no'), $this->col('amount', 'Amount', 'money')],
            $rows
        );
    }

    private function reportTeacherPayments(array $f, string $from, string $to): array
    {
        $date = 'COALESCE(tp.payment_date, DATE(tp.created_at))';
        $q = DB::table('teacher_payments as tp')->join('users as u', 'u.id', '=', 'tp.teacher_id')->whereNull('tp.deleted_at')
            ->whereRaw("$date BETWEEN ? AND ?", [$from, $to])
            ->when($this->has($f, 'teacher_id'), fn ($q) => $q->where('tp.teacher_id', $f['teacher_id']))
            ->when($this->has($f, 'status'), fn ($q) => $q->where('tp.status', $f['status']));

        $rows = (clone $q)->orderByDesc('tp.id')->limit(self::ROW_LIMIT)
            ->get(['u.name as teacher', 'tp.period_start', 'tp.period_end', 'tp.total_classes', 'tp.gross_amount', 'tp.deduction_amount', 'tp.amount', 'tp.payment_method as method', 'tp.payment_date as date', 'tp.status']);
        $byTeacher = (clone $q)->selectRaw('u.name as label, SUM(tp.amount) as total')->groupBy('u.id', 'u.name')->orderByDesc('total')->limit(10)->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total]);
        $byStatus = (clone $q)->selectRaw('tp.status as label, SUM(tp.amount) as total')->groupBy('tp.status')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (float) $r->total]);

        $released = (float) (clone $q)->where('tp.status', 'released')->sum('tp.amount');
        $pending = (float) (clone $q)->where('tp.status', '!=', 'released')->sum('tp.amount');

        return $this->out(
            [
                $this->card('Total payable', $released + $pending, 'money'),
                $this->card('Released', $released, 'money'),
                $this->card('Pending', $pending, 'money'),
                $this->card('Deductions', (float) (clone $q)->sum('tp.deduction_amount'), 'money'),
            ],
            [
                $this->chart('bar', 'Top teachers by amount', 'label', [['key' => 'total', 'label' => 'Amount']], $byTeacher),
                $this->chart('pie', 'By status', 'label', [['key' => 'total', 'label' => 'Amount']], $byStatus),
            ],
            [$this->col('teacher', 'Teacher'), $this->col('period_start', 'From', 'date'), $this->col('period_end', 'To', 'date'), $this->col('total_classes', 'Classes', 'number'),
                $this->col('gross_amount', 'Gross', 'money'), $this->col('deduction_amount', 'Deduction', 'money'), $this->col('amount', 'Net', 'money'),
                $this->col('method', 'Method'), $this->col('date', 'Paid on', 'date'), $this->col('status', 'Status', 'status')],
            $rows
        );
    }

    private function reportStaffSalary(array $f, string $from, string $to): array
    {
        $date = 'COALESCE(sp.payment_date, DATE(sp.created_at))';
        $q = DB::table('staff_payments as sp')->join('users as u', 'u.id', '=', 'sp.staff_id')->whereNull('sp.deleted_at')
            ->whereRaw("$date BETWEEN ? AND ?", [$from, $to])
            ->when($this->has($f, 'staff_id'), fn ($q) => $q->where('sp.staff_id', $f['staff_id']))
            ->when($this->has($f, 'status'), fn ($q) => $q->where('sp.status', $f['status']));

        $rows = (clone $q)->orderByDesc('sp.id')->limit(self::ROW_LIMIT)
            ->get(['u.name as staff', 'sp.salary_month', 'sp.salary_amount', 'sp.bonus_amount', 'sp.deduction_amount', 'sp.final_amount', 'sp.payment_method as method', 'sp.payment_date as date', 'sp.status']);
        $byMonth = (clone $q)->selectRaw("DATE_FORMAT(sp.salary_month, '%Y-%m') as label, SUM(sp.final_amount) as total")->groupBy('label')->orderBy('label')->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total]);
        $byStatus = (clone $q)->selectRaw('sp.status as label, SUM(sp.final_amount) as total')->groupBy('sp.status')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (float) $r->total]);

        $released = (float) (clone $q)->where('sp.status', 'released')->sum('sp.final_amount');
        $pending = (float) (clone $q)->where('sp.status', '!=', 'released')->sum('sp.final_amount');

        return $this->out(
            [
                $this->card('Total salary', $released + $pending, 'money'),
                $this->card('Released', $released, 'money'),
                $this->card('Pending', $pending, 'money'),
                $this->card('Bonus given', (float) (clone $q)->sum('sp.bonus_amount'), 'money'),
            ],
            [
                $this->chart('bar', 'Salary by month', 'label', [['key' => 'total', 'label' => 'Salary']], $byMonth),
                $this->chart('pie', 'By status', 'label', [['key' => 'total', 'label' => 'Amount']], $byStatus),
            ],
            [$this->col('staff', 'Staff'), $this->col('salary_month', 'Month', 'date'), $this->col('salary_amount', 'Salary', 'money'), $this->col('bonus_amount', 'Bonus', 'money'),
                $this->col('deduction_amount', 'Deduction', 'money'), $this->col('final_amount', 'Net', 'money'), $this->col('method', 'Method'),
                $this->col('date', 'Paid on', 'date'), $this->col('status', 'Status', 'status')],
            $rows
        );
    }

    private function reportPendingPayouts(array $f, string $from, string $to): array
    {
        $rows = collect();

        if (($f['kind'] ?? '') !== 'staff') {
            $rows = $rows->concat(DB::table('teacher_payments as tp')->join('users as u', 'u.id', '=', 'tp.teacher_id')->whereNull('tp.deleted_at')
                ->where('tp.status', '!=', 'released')
                ->get(['u.name as person', DB::raw("'Teacher' as kind"), DB::raw("CONCAT(tp.period_start, ' → ', tp.period_end) as period"), 'tp.amount', 'tp.created_at']));
        }
        if (($f['kind'] ?? '') !== 'teacher') {
            $rows = $rows->concat(DB::table('staff_payments as sp')->join('users as u', 'u.id', '=', 'sp.staff_id')->whereNull('sp.deleted_at')
                ->where('sp.status', '!=', 'released')
                ->get(['u.name as person', DB::raw("'Staff' as kind"), DB::raw("DATE_FORMAT(sp.salary_month, '%Y-%m') as period"), 'sp.final_amount as amount', 'sp.created_at']));
        }

        $rows = $rows->sortByDesc('amount')->values();
        $byKind = $rows->groupBy('kind')->map(fn ($g, $k) => ['label' => $k, 'total' => (float) $g->sum('amount')])->values();

        return $this->out(
            [
                $this->card('Total pending', (float) $rows->sum('amount'), 'money'),
                $this->card('Payments', $rows->count()),
                $this->card('Teachers', $rows->where('kind', 'Teacher')->count()),
                $this->card('Staff', $rows->where('kind', 'Staff')->count()),
            ],
            [$this->chart('pie', 'Pending by type', 'label', [['key' => 'total', 'label' => 'Amount']], $byKind)],
            [$this->col('person', 'Name'), $this->col('kind', 'Type'), $this->col('period', 'Period'), $this->col('amount', 'Amount', 'money'), $this->col('created_at', 'Created', 'date')],
            $rows
        );
    }

    private function reportCouponUsage(array $f, string $from, string $to): array
    {
        $q = DB::table('coupon_usages as cu')->join('coupons as c', 'c.id', '=', 'cu.coupon_id')->leftJoin('users as u', 'u.id', '=', 'cu.user_id')
            ->whereRaw('DATE(cu.created_at) BETWEEN ? AND ?', [$from, $to]);

        $rows = (clone $q)->orderByDesc('cu.id')->limit(self::ROW_LIMIT)
            ->get(['cu.created_at as date', 'c.code', 'u.name as user', 'cu.original_amount', 'cu.discount_amount', 'cu.final_amount']);
        $byCoupon = (clone $q)->selectRaw('c.code as label, SUM(cu.discount_amount) as total, COUNT(*) as uses')->groupBy('c.id', 'c.code')->orderByDesc('total')->limit(10)->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total]);

        $uses = (clone $q)->count();
        $discount = (float) (clone $q)->sum('cu.discount_amount');

        return $this->out(
            [
                $this->card('Times used', $uses),
                $this->card('Discount given', $discount, 'money'),
                $this->card('Average discount', $uses ? round($discount / $uses, 2) : 0, 'money'),
                $this->card('Coupons used', (clone $q)->distinct('cu.coupon_id')->count('cu.coupon_id')),
            ],
            [$this->chart('bar', 'Discount by coupon', 'label', [['key' => 'total', 'label' => 'Discount']], $byCoupon)],
            [$this->col('date', 'Date', 'date'), $this->col('code', 'Coupon'), $this->col('user', 'Student'), $this->col('original_amount', 'Original', 'money'),
                $this->col('discount_amount', 'Discount', 'money'), $this->col('final_amount', 'Final', 'money')],
            $rows
        );
    }

    /* ─────────────────────────────────────────────────────────────────────
     |  Admissions
     ───────────────────────────────────────────────────────────────────── */

    private const EFFECTIVE_STATUS = "CASE WHEN a.status = 'active' AND a.expiry_date IS NOT NULL AND a.expiry_date < CURDATE() THEN 'expired' ELSE a.status END";

    private function reportAdmissions(array $f, string $from, string $to): array
    {
        $eff = self::EFFECTIVE_STATUS;
        $q = DB::table('admissions as a')->join('users as s', 's.id', '=', 'a.student_id')->join('courses as c', 'c.id', '=', 'a.course_id')
            ->whereNull('a.deleted_at')->whereBetween('a.admission_date', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('a.course_id', $f['course_id']))
            ->when($this->has($f, 'status'), fn ($q) => $q->whereRaw("($eff) = ?", [$f['status']]));

        [$expr] = $this->bucket('a.admission_date', $from, $to);

        $series = (clone $q)->selectRaw("$expr as label, COUNT(*) as total")->groupBy('label')->orderBy('label')->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (int) $r->total]);
        $byStatus = (clone $q)->selectRaw("($eff) as label, COUNT(*) as total")->groupBy('label')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (int) $r->total]);
        $rows = (clone $q)->orderByDesc('a.id')->limit(self::ROW_LIMIT)
            ->selectRaw("a.admission_date as date, s.name as student, s.phone, c.name as course, a.net_fee, a.discount_amount, a.expiry_date, ($eff) as status")->get();

        $total = (clone $q)->count();
        $byStatusMap = $byStatus->pluck('total', 'label');

        return $this->out(
            [
                $this->card('Admissions', $total),
                $this->card('Active', (int) ($byStatusMap['Active'] ?? 0)),
                $this->card('Expired', (int) ($byStatusMap['Expired'] ?? 0)),
                $this->card('Fees billed', (float) (clone $q)->sum('a.net_fee'), 'money'),
            ],
            [
                $this->chart('line', 'Admissions over time', 'label', [['key' => 'total', 'label' => 'Admissions']], $series),
                $this->chart('pie', 'By status', 'label', [['key' => 'total', 'label' => 'Admissions']], $byStatus),
            ],
            [$this->col('date', 'Admitted', 'date'), $this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'),
                $this->col('net_fee', 'Fee', 'money'), $this->col('discount_amount', 'Discount', 'money'), $this->col('expiry_date', 'Expiry', 'date'), $this->col('status', 'Status', 'status')],
            $rows
        );
    }

    private function reportExpiringAdmissions(array $f, string $from, string $to): array
    {
        $days = (int) ($f['days'] ?? 30);
        $q = DB::table('admissions as a')->join('users as s', 's.id', '=', 'a.student_id')->join('courses as c', 'c.id', '=', 'a.course_id')
            ->whereNull('a.deleted_at')->where('a.status', 'active')
            ->whereRaw('a.expiry_date BETWEEN CURDATE() AND DATE_ADD(CURDATE(), INTERVAL ? DAY)', [$days])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('a.course_id', $f['course_id']));

        $rows = (clone $q)->orderBy('a.expiry_date')->limit(self::ROW_LIMIT)
            ->selectRaw('s.name as student, s.phone, c.name as course, a.expiry_date, DATEDIFF(a.expiry_date, CURDATE()) as days_left, a.net_fee')->get();
        $byCourse = (clone $q)->selectRaw('c.name as label, COUNT(*) as total')->groupBy('c.id', 'c.name')->orderByDesc('total')->limit(10)->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (int) $r->total]);

        return $this->out(
            [
                $this->card("Expiring in $days days", $rows->count()),
                $this->card('Within 7 days', $rows->where('days_left', '<=', 7)->count()),
                $this->card('Fees at stake', (float) $rows->sum('net_fee'), 'money'),
                $this->card('Courses affected', $byCourse->count()),
            ],
            [$this->chart('bar', 'Expiring by course', 'label', [['key' => 'total', 'label' => 'Admissions']], $byCourse)],
            [$this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'), $this->col('expiry_date', 'Expires', 'date'),
                $this->col('days_left', 'Days left', 'number'), $this->col('net_fee', 'Fee', 'money')],
            $rows
        );
    }

    private function reportRenewals(array $f, string $from, string $to): array
    {
        $q = DB::table('admission_renewals as r')->join('users as s', 's.id', '=', 'r.student_id')->join('courses as c', 'c.id', '=', 'r.course_id')
            ->whereNull('r.deleted_at')->whereBetween('r.renewal_from', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('r.course_id', $f['course_id']))
            ->when($this->has($f, 'status'), fn ($q) => $q->where('r.status', $f['status']));

        $rows = (clone $q)->orderByDesc('r.id')->limit(self::ROW_LIMIT)
            ->get(['s.name as student', 's.phone', 'c.name as course', 'r.current_expiry_date', 'r.renewal_from', 'r.renewal_to', 'r.final_amount', 'r.paid_at', 'r.status']);
        $byStatus = (clone $q)->selectRaw('r.status as label, COUNT(*) as total, SUM(r.final_amount) as amount')->groupBy('r.status')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (int) $r->total, 'amount' => (float) $r->amount]);
        $byMonth = (clone $q)->selectRaw("DATE_FORMAT(r.renewal_from, '%Y-%m') as label, SUM(CASE WHEN r.status='paid' THEN r.final_amount ELSE 0 END) as paid, SUM(CASE WHEN r.status='pending' THEN r.final_amount ELSE 0 END) as pending")
            ->groupBy('label')->orderBy('label')->get()->map(fn ($r) => ['label' => $r->label, 'paid' => (float) $r->paid, 'pending' => (float) $r->pending]);

        $paid = (float) (clone $q)->where('r.status', 'paid')->sum('r.final_amount');
        $pending = (float) (clone $q)->where('r.status', 'pending')->sum('r.final_amount');

        return $this->out(
            [
                $this->card('Renewals', (clone $q)->count()),
                $this->card('Collected', $paid, 'money'),
                $this->card('Pending', $pending, 'money'),
                $this->card('Paid rate', $this->pct($paid, $paid + $pending), 'percent'),
            ],
            [
                $this->chart('bar', 'Renewal amounts by month', 'label', [['key' => 'paid', 'label' => 'Paid'], ['key' => 'pending', 'label' => 'Pending']], $byMonth),
                $this->chart('pie', 'By status', 'label', [['key' => 'total', 'label' => 'Renewals']], $byStatus),
            ],
            [$this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'), $this->col('current_expiry_date', 'Old expiry', 'date'),
                $this->col('renewal_to', 'New expiry', 'date'), $this->col('final_amount', 'Amount', 'money'), $this->col('paid_at', 'Paid on', 'date'), $this->col('status', 'Status', 'status')],
            $rows
        );
    }

    private function reportOutstandingRenewals(array $f, string $from, string $to): array
    {
        $q = DB::table('admission_renewals as r')->join('users as s', 's.id', '=', 'r.student_id')->join('courses as c', 'c.id', '=', 'r.course_id')
            ->whereNull('r.deleted_at')->where('r.status', 'pending')->whereRaw('r.current_expiry_date < CURDATE()')
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('r.course_id', $f['course_id']));

        $rows = (clone $q)->orderBy('r.current_expiry_date')->limit(self::ROW_LIMIT)
            ->selectRaw('s.name as student, s.phone, c.name as course, r.current_expiry_date, DATEDIFF(CURDATE(), r.current_expiry_date) as days_overdue, r.final_amount')->get();
        $byCourse = (clone $q)->selectRaw('c.name as label, SUM(r.final_amount) as total')->groupBy('c.id', 'c.name')->orderByDesc('total')->limit(10)->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (float) $r->total]);

        return $this->out(
            [
                $this->card('Outstanding amount', (float) $rows->sum('final_amount'), 'money'),
                $this->card('Students', $rows->pluck('student')->unique()->count()),
                $this->card('Over 30 days', $rows->where('days_overdue', '>', 30)->count()),
                $this->card('Longest overdue', (int) $rows->max('days_overdue'), 'number', 'days'),
            ],
            [$this->chart('bar', 'Outstanding by course', 'label', [['key' => 'total', 'label' => 'Outstanding']], $byCourse)],
            [$this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'), $this->col('current_expiry_date', 'Expired on', 'date'),
                $this->col('days_overdue', 'Days overdue', 'number'), $this->col('final_amount', 'Amount', 'money')],
            $rows
        );
    }

    /* ─────────────────────────────────────────────────────────────────────
     |  Attendance
     ───────────────────────────────────────────────────────────────────── */

    private function reportStudentAttendance(array $f, string $from, string $to): array
    {
        $rows = DB::table('student_attendances as t')->join('courses as c', 'c.id', '=', 't.course_id')
            ->whereBetween('t.attendance_date', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('t.course_id', $f['course_id']))
            ->selectRaw("c.name as course, COUNT(*) as total, SUM(t.status='present') as present, SUM(t.status='absent') as absent, SUM(t.status='late') as late, SUM(t.status='leave') as on_leave")
            ->groupBy('c.id', 'c.name')->orderBy('c.name')->get()
            ->map(fn ($r) => (array) $r + ['rate' => $this->pct($r->present + $r->late, $r->total)]);

        $tot = $rows->sum('total');

        return $this->out(
            [
                $this->card('Attendance rate', $this->pct($rows->sum('present') + $rows->sum('late'), $tot), 'percent'),
                $this->card('Records', $tot),
                $this->card('Absent', (int) $rows->sum('absent')),
                $this->card('Late', (int) $rows->sum('late')),
            ],
            [
                $this->chart('bar', 'Attendance % by course', 'course', [['key' => 'rate', 'label' => 'Attendance %']], $rows),
                $this->chart('pie', 'Overall', 'label', [['key' => 'value', 'label' => 'Records']], [
                    ['label' => 'Present', 'value' => (int) $rows->sum('present')], ['label' => 'Absent', 'value' => (int) $rows->sum('absent')],
                    ['label' => 'Late', 'value' => (int) $rows->sum('late')], ['label' => 'Leave', 'value' => (int) $rows->sum('on_leave')],
                ]),
            ],
            [$this->col('course', 'Course'), $this->col('total', 'Records', 'number'), $this->col('present', 'Present', 'number'), $this->col('absent', 'Absent', 'number'),
                $this->col('late', 'Late', 'number'), $this->col('on_leave', 'Leave', 'number'), $this->col('rate', 'Attendance %', 'percent')],
            $rows
        );
    }

    private function reportLowAttendance(array $f, string $from, string $to): array
    {
        $threshold = (int) ($f['threshold'] ?? 75);

        $rows = DB::table('student_attendances as t')->join('users as s', 's.id', '=', 't.student_id')->join('courses as c', 'c.id', '=', 't.course_id')
            ->whereBetween('t.attendance_date', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('t.course_id', $f['course_id']))
            ->selectRaw("s.name as student, s.phone, c.name as course, COUNT(*) as total, SUM(t.status IN ('present','late')) as attended, SUM(t.status='absent') as absent")
            ->groupBy('s.id', 's.name', 's.phone', 'c.id', 'c.name')->get()
            ->map(fn ($r) => (array) $r + ['rate' => $this->pct($r->attended, $r->total)])
            ->filter(fn ($r) => $r['rate'] < $threshold)->sortBy('rate')->values();

        return $this->out(
            [
                $this->card("Below $threshold%", $rows->count(), 'number', 'students'),
                $this->card('Lowest', (float) ($rows->min('rate') ?? 0), 'percent'),
                $this->card('Average of these', round((float) ($rows->avg('rate') ?? 0), 1), 'percent'),
                $this->card('Absences', (int) $rows->sum('absent')),
            ],
            [$this->chart('bar', 'Lowest attendance', 'student', [['key' => 'rate', 'label' => 'Attendance %']], $rows->take(15))],
            [$this->col('student', 'Student'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'), $this->col('total', 'Records', 'number'),
                $this->col('absent', 'Absent', 'number'), $this->col('rate', 'Attendance %', 'percent')],
            $rows
        );
    }

    private function reportTeacherAttendance(array $f, string $from, string $to): array
    {
        $rows = DB::table('teacher_attendances as t')->join('users as u', 'u.id', '=', 't.teacher_id')
            ->whereBetween('t.attendance_date', [$from, $to])
            ->when($this->has($f, 'teacher_id'), fn ($q) => $q->where('t.teacher_id', $f['teacher_id']))
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('t.course_id', $f['course_id']))
            ->selectRaw("u.name as teacher, COUNT(*) as total, SUM(t.status='present') as present, SUM(t.status='absent') as absent, SUM(t.status='late') as late")
            ->groupBy('u.id', 'u.name')->orderBy('u.name')->get()
            ->map(fn ($r) => (array) $r + ['rate' => $this->pct($r->present + $r->late, $r->total)]);

        return $this->out(
            [
                $this->card('Attendance rate', $this->pct($rows->sum('present') + $rows->sum('late'), $rows->sum('total')), 'percent'),
                $this->card('Teachers', $rows->count()),
                $this->card('Absent days', (int) $rows->sum('absent')),
                $this->card('Late', (int) $rows->sum('late')),
            ],
            [$this->chart('bar', 'Attendance % by teacher', 'teacher', [['key' => 'rate', 'label' => 'Attendance %']], $rows)],
            [$this->col('teacher', 'Teacher'), $this->col('total', 'Records', 'number'), $this->col('present', 'Present', 'number'), $this->col('absent', 'Absent', 'number'),
                $this->col('late', 'Late', 'number'), $this->col('rate', 'Attendance %', 'percent')],
            $rows
        );
    }

    private function reportStaffAttendance(array $f, string $from, string $to): array
    {
        $rows = DB::table('staff_attendances as t')->join('users as u', 'u.id', '=', 't.staff_id')
            ->whereBetween('t.attendance_date', [$from, $to])
            ->when($this->has($f, 'staff_id'), fn ($q) => $q->where('t.staff_id', $f['staff_id']))
            ->selectRaw("u.name as staff, COUNT(*) as total, SUM(t.status='present') as present, SUM(t.status='absent') as absent, SUM(t.status='late') as late, SUM(t.status='half_day') as half_day")
            ->groupBy('u.id', 'u.name')->orderBy('u.name')->get()
            ->map(fn ($r) => (array) $r + ['rate' => $this->pct($r->present + $r->late + 0.5 * $r->half_day, $r->total)]);

        return $this->out(
            [
                $this->card('Attendance rate', $this->pct($rows->sum('present') + $rows->sum('late') + 0.5 * $rows->sum('half_day'), $rows->sum('total')), 'percent'),
                $this->card('Staff', $rows->count()),
                $this->card('Absent days', (int) $rows->sum('absent')),
                $this->card('Half days', (int) $rows->sum('half_day')),
            ],
            [$this->chart('bar', 'Attendance % by staff', 'staff', [['key' => 'rate', 'label' => 'Attendance %']], $rows)],
            [$this->col('staff', 'Staff'), $this->col('total', 'Records', 'number'), $this->col('present', 'Present', 'number'), $this->col('absent', 'Absent', 'number'),
                $this->col('late', 'Late', 'number'), $this->col('half_day', 'Half day', 'number'), $this->col('rate', 'Attendance %', 'percent')],
            $rows
        );
    }

    private function reportDailyAbsentees(array $f, string $from, string $to): array
    {
        $date = !empty($f['date']) ? Carbon::parse($f['date'])->toDateString() : now()->toDateString();
        $role = $f['role'] ?? 'student';

        if ($role === 'teacher') {
            $rows = DB::table('teacher_attendances as t')->join('users as u', 'u.id', '=', 't.teacher_id')->leftJoin('courses as c', 'c.id', '=', 't.course_id')
                ->where('t.attendance_date', $date)->where('t.status', 'absent')->orderBy('u.name')
                ->get(['u.name', 'u.phone', 'c.name as course', 't.remarks']);
        } elseif ($role === 'staff') {
            $rows = DB::table('staff_attendances as t')->join('users as u', 'u.id', '=', 't.staff_id')
                ->where('t.attendance_date', $date)->where('t.status', 'absent')->orderBy('u.name')
                ->get(['u.name', 'u.phone', DB::raw('NULL as course'), 't.remarks']);
        } else {
            $rows = DB::table('student_attendances as t')->join('users as u', 'u.id', '=', 't.student_id')->leftJoin('courses as c', 'c.id', '=', 't.course_id')
                ->where('t.attendance_date', $date)->where('t.status', 'absent')->orderBy('u.name')
                ->get(['u.name', 'u.phone', 'c.name as course', 't.remarks']);
        }

        $byCourse = $rows->groupBy(fn ($r) => $r->course ?? '—')->map(fn ($g, $k) => ['label' => $k, 'total' => $g->count()])->values()->sortByDesc('total')->take(10);

        return $this->out(
            [$this->card('Absent on ' . $date, $rows->count(), 'number', ucfirst($role) . 's'), $this->card('Courses affected', $byCourse->count())],
            [$this->chart('bar', 'Absent by course', 'label', [['key' => 'total', 'label' => 'Absent']], $byCourse)],
            [$this->col('name', 'Name'), $this->col('phone', 'Mobile'), $this->col('course', 'Course'), $this->col('remarks', 'Remarks')],
            $rows
        );
    }

    /* ─────────────────────────────────────────────────────────────────────
     |  Academics & people
     ───────────────────────────────────────────────────────────────────── */

    private function reportClassReport(array $f, string $from, string $to): array
    {
        $q = DB::table('course_classes as k')->join('courses as c', 'c.id', '=', 'k.course_id')->leftJoin('users as t', 't.id', '=', 'k.teacher_id')
            ->whereRaw('DATE(k.scheduled_date) BETWEEN ? AND ?', [$from, $to])
            ->when($this->has($f, 'course_id'), fn ($q) => $q->where('k.course_id', $f['course_id']))
            ->when($this->has($f, 'teacher_id'), fn ($q) => $q->where('k.teacher_id', $f['teacher_id']))
            ->when($this->has($f, 'status'), fn ($q) => $q->where('k.status', $f['status']));

        [$expr] = $this->bucket('k.scheduled_date', $from, $to);

        $series = (clone $q)->selectRaw("$expr as label, COUNT(*) as total")->groupBy('label')->orderBy('label')->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (int) $r->total]);
        $byStatus = (clone $q)->selectRaw('k.status as label, COUNT(*) as total')->groupBy('k.status')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (int) $r->total]);
        $rows = (clone $q)->orderByDesc('k.scheduled_date')->limit(self::ROW_LIMIT)
            ->get(['k.scheduled_date as date', 'k.class_number', 'k.title', 'c.name as course', 't.name as teacher', 'k.duration_minutes', 'k.status']);

        $map = $byStatus->pluck('total', 'label');
        $total = (clone $q)->count();

        return $this->out(
            [
                $this->card('Classes', $total),
                $this->card('Completed', (int) ($map['Completed'] ?? 0)),
                $this->card('Cancelled', (int) ($map['Cancelled'] ?? 0)),
                $this->card('Completion rate', $this->pct((int) ($map['Completed'] ?? 0), $total), 'percent'),
            ],
            [
                $this->chart('line', 'Classes over time', 'label', [['key' => 'total', 'label' => 'Classes']], $series),
                $this->chart('pie', 'By status', 'label', [['key' => 'total', 'label' => 'Classes']], $byStatus),
            ],
            [$this->col('date', 'Scheduled', 'datetime'), $this->col('class_number', '#', 'number'), $this->col('title', 'Title'), $this->col('course', 'Course'),
                $this->col('teacher', 'Teacher'), $this->col('duration_minutes', 'Minutes', 'number'), $this->col('status', 'Status', 'status')],
            $rows
        );
    }

    private function reportTeacherWorkload(array $f, string $from, string $to): array
    {
        $rows = DB::table('course_classes as k')->join('users as t', 't.id', '=', 'k.teacher_id')
            ->whereRaw('DATE(k.scheduled_date) BETWEEN ? AND ?', [$from, $to])
            ->when($this->has($f, 'teacher_id'), fn ($q) => $q->where('k.teacher_id', $f['teacher_id']))
            ->selectRaw("t.name as teacher, COUNT(*) as classes, SUM(k.status='completed') as completed, SUM(k.status='cancelled') as cancelled,
                ROUND(SUM(CASE WHEN k.status='completed' THEN k.duration_minutes ELSE 0 END)/60, 1) as hours, COUNT(DISTINCT k.course_id) as courses")
            ->groupBy('t.id', 't.name')->orderByDesc('classes')->get()->map(fn ($r) => (array) $r);

        return $this->out(
            [
                $this->card('Teachers', $rows->count()),
                $this->card('Classes', (int) $rows->sum('classes')),
                $this->card('Teaching hours', (float) $rows->sum('hours'), 'number'),
                $this->card('Cancelled', (int) $rows->sum('cancelled')),
            ],
            [$this->chart('bar', 'Classes per teacher', 'teacher', [['key' => 'completed', 'label' => 'Completed'], ['key' => 'cancelled', 'label' => 'Cancelled']], $rows->take(15))],
            [$this->col('teacher', 'Teacher'), $this->col('courses', 'Courses', 'number'), $this->col('classes', 'Classes', 'number'), $this->col('completed', 'Completed', 'number'),
                $this->col('cancelled', 'Cancelled', 'number'), $this->col('hours', 'Hours taught', 'number')],
            $rows
        );
    }

    private function reportRegistrations(array $f, string $from, string $to): array
    {
        $q = DB::table('users as u')->whereNull('u.deleted_at')->whereRaw('DATE(u.created_at) BETWEEN ? AND ?', [$from, $to])
            ->when($this->has($f, 'role'), fn ($q) => $q->where('u.acc_type', $f['role']));

        [$expr] = $this->bucket('u.created_at', $from, $to);

        $series = (clone $q)->selectRaw("$expr as label, COUNT(*) as total")->groupBy('label')->orderBy('label')->get()
            ->map(fn ($r) => ['label' => $r->label, 'total' => (int) $r->total]);
        $byRole = (clone $q)->selectRaw('u.acc_type as label, COUNT(*) as total')->groupBy('u.acc_type')->get()
            ->map(fn ($r) => ['label' => ucfirst((string) $r->label), 'total' => (int) $r->total]);
        $rows = (clone $q)->orderByDesc('u.id')->limit(self::ROW_LIMIT)->get(['u.created_at as date', 'u.name', 'u.email', 'u.phone', 'u.acc_type as role']);

        $map = $byRole->pluck('total', 'label');

        return $this->out(
            [
                $this->card('New users', (clone $q)->count()),
                $this->card('Students', (int) ($map['Student'] ?? 0)),
                $this->card('Teachers', (int) ($map['Teacher'] ?? 0)),
                $this->card('Staff', (int) ($map['Staff'] ?? 0)),
            ],
            [
                $this->chart('line', 'Registrations over time', 'label', [['key' => 'total', 'label' => 'Users']], $series),
                $this->chart('pie', 'By role', 'label', [['key' => 'total', 'label' => 'Users']], $byRole),
            ],
            [$this->col('date', 'Joined', 'date'), $this->col('name', 'Name'), $this->col('email', 'Email'), $this->col('phone', 'Mobile'), $this->col('role', 'Role')],
            $rows
        );
    }
}
