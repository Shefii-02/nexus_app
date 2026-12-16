<?php

namespace App\Repositories\AdmissionRenewal;

use App\Models\AdmissionRenewal;

class AdmissionRenewalRepository
implements AdmissionRenewalRepositoryInterface
{
    /** student / course search shared by the list and due queries */
    private function applySearch($query, array $filters)
    {
        return $query->when(!empty($filters['search']), function ($q) use ($filters) {
            $like = '%' . $filters['search'] . '%';
            $q->where(function ($w) use ($like) {
                $w->whereHas('student', fn ($s) => $s->where('name', 'like', $like)
                        ->orWhere('phone', 'like', $like)
                        ->orWhere('email', 'like', $like))
                    ->orWhereHas('course', fn ($c) => $c->where('name', 'like', $like)
                        ->orWhere('code', 'like', $like));
            });
        });
    }

    public function all(array $filters = [])
    {
        $query = AdmissionRenewal::with([
            'student',
            'course',
            'admission'
        ])
        ->when(!empty($filters['status']), fn ($q) => $q->where('status', $filters['status']));

        return $this->applySearch($query, $filters)
            ->latest()
            ->paginate($filters['per_page'] ?? 15);
    }

    public function due(array $filters = [])
    {
        $query = AdmissionRenewal::with([
            'student',
            'course',
            'admission'
        ])
        ->where('status', 'pending');

        return $this->applySearch($query, $filters)
            ->orderBy('current_expiry_date')
            ->paginate($filters['per_page'] ?? 20);
    }

    public function find(int $id)
    {
        return AdmissionRenewal::with([
            'student',
            'course',
            'admission'
        ])
        ->findOrFail($id);
    }

    public function create(array $data)
    {
        return AdmissionRenewal::create($data);
    }

    public function update(
        int $id,
        array $data
    ) {
        $renewal =
            AdmissionRenewal::findOrFail($id);

        $renewal->update($data);

        return $renewal;
    }

    public function delete(int $id)
    {
        return AdmissionRenewal::destroy($id);
    }
}
