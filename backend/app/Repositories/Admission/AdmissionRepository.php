<?php

namespace App\Repositories\Admission;

use App\Models\Admission;

class AdmissionRepository implements AdmissionRepositoryInterface
{
    protected array $defaultRelations = [
        'student',
        'course',
        'teacher',
        'payments',
    ];

    public function all(array $filters = [])
    {
        return Admission::query()
            ->select('admissions.*')
            // how many admissions this student has in total
            ->selectSub(
                Admission::query()
                    ->from('admissions as a2')
                    ->selectRaw('count(*)')
                    ->whereColumn('a2.student_id', 'admissions.student_id')
                    ->whereNull('a2.deleted_at'),
                'student_admissions_count'
            )
            // the course chat group (conversation) and whether this student is in it
            ->selectSub(
                \App\Models\Conversation::query()
                    ->select('id')
                    ->where('type', 'group')
                    ->whereColumn('module_id', 'admissions.course_id')
                    ->whereNull('deleted_at')
                    ->limit(1),
                'group_id'
            )
            ->selectRaw("EXISTS (
                SELECT 1 FROM conversation_participants cp
                JOIN conversations c ON c.id = cp.conversation_id
                WHERE c.type = 'group' AND c.module_id = admissions.course_id AND c.deleted_at IS NULL
                  AND cp.user_id = admissions.student_id AND cp.status = 'active' AND cp.deleted_at IS NULL
            ) as in_group")
            ->with($this->defaultRelations)
            ->when(!empty($filters['search']), function ($q) use ($filters) {
                $q->where(function ($w) use ($filters) {
                    $like = "%{$filters['search']}%";
                    $w->whereHas('student', fn ($s) => $s->where('name', 'like', $like)
                            ->orWhere('phone', 'like', $like)
                            ->orWhere('email', 'like', $like))
                        ->orWhereHas('course', fn ($c) => $c->where('name', 'like', $like)
                            ->orWhere('code', 'like', $like));
                });
            })
            ->latest()
            ->paginate($filters['per_page'] ?? 15);
    }

    public function find(int $id)
    {
        return Admission::with($this->defaultRelations)->find($id);
    }

    public function findWithRelations(int $id, array $relations = [])
    {
        return Admission::with($relations)->find($id);
    }

    public function create(array $data)
    {
        return Admission::create($data);
    }

    public function update(int $id, array $data)
    {
        $admission = Admission::findOrFail($id);
        $admission->update($data);
        return $admission->fresh($this->defaultRelations);
    }

    public function delete(int $id): bool
    {
        $admission = Admission::find($id);

        if (!$admission) {
            return false;
        }

        return $admission->delete();
    }

    public function exists(int $id): bool
    {
        return Admission::where('id', $id)->exists();
    }
}
