import { formatDate } from '../../../utils/dateTime'
import { effectiveStatus, expiryLabel, daysLeft } from '../admissionStatus'
// src/modules/admissions/components/AdmissionTable.tsx

import Button from '../../../components/Button'

interface Props {
  data: any[]
  loading?: boolean
  onView: (id: number) => void
  onEdit: (id: number) => void
  onDelete: (id: number) => void
  onAddToGroup?: (id: number) => void
  addingId?: number | null
}

const AdmissionTable = ({
  data,
  loading,
  onView,
  onEdit,
  onDelete,
  onAddToGroup,
  addingId,
}: Props) => {
  if (loading) {
    return (
      <div className="bg-white rounded-xl p-6">
        Loading admissions...
      </div>
    )
  }

  return (
    <div className="overflow-x-auto bg-white rounded-xl shadow-sm border">
      <table className="w-full text-sm">
        <thead>
          <tr className="bg-gray-50">
            <th className="p-3 text-left">
              Student
            </th>

            <th className="p-3 text-left">
              Course
            </th>

            <th className="p-3 text-left">
              Admission Date
            </th>

            <th className="p-3 text-left">
              Expiry Date
            </th>

            <th className="p-3 text-left">
              Fee
            </th>

            <th className="p-3 text-left">
              Status
            </th>

            <th className="p-3 text-left">
              In Group
            </th>

            <th className="p-3 text-right">
              Actions
            </th>
          </tr>
        </thead>

        <tbody>
          {data?.length === 0 && (
            <tr>
              <td
                colSpan={8}
                className="p-6 text-center text-gray-500"
              >
                No admissions found
              </td>
            </tr>
          )}

          {data?.map((item) => (
            <tr
              key={item.id}
              className="border-t hover:bg-gray-50"
            >
              {/* Student */}
              <td className="p-3">
                <div className="font-medium">
                  {item.student?.name ||
                    item.student_name}
                </div>

                <div className="text-xs text-gray-500">
                  {item.student?.phone ||
                    item.phone}
                </div>

                {item.student_admissions_count != null && (
                  <span className="mt-1 inline-block rounded-full bg-blue-50 px-2 py-0.5 text-xs text-blue-700">
                    {item.student_admissions_count} admission{item.student_admissions_count === 1 ? '' : 's'}
                  </span>
                )}
              </td>

              {/* Course */}
              <td className="p-3">
                <div className="font-medium">
                  {item.course?.name ||
                    item.course_name}
                </div>
              </td>

              {/* Admission Date */}
              <td className="p-3">
                {formatDate(item.admission_date)}
              </td>

              {/* Expiry Date */}
              <td className="p-3">
                {formatDate(item.expiry_date)}
                {expiryLabel(item.expiry_date) && (
                  <div
                    className={`text-xs ${
                      (daysLeft(item.expiry_date) ?? 1) < 0
                        ? 'text-red-600'
                        : (daysLeft(item.expiry_date) ?? 99) <= 7
                        ? 'text-amber-600'
                        : 'text-gray-500'
                    }`}
                  >
                    {expiryLabel(item.expiry_date)}
                  </div>
                )}
              </td>

              {/* Fee */}
              <td className="p-3">
                ₹
                {item.net_fee ??
                  item.final_amount ??
                  0}
              </td>

              {/* Status */}
              <td className="p-3">
                {(() => {
                  const status = effectiveStatus(item)
                  return (
                    <span
                      className={`px-2 py-1 rounded-full text-xs font-medium capitalize ${
                        status === 'active'
                          ? 'bg-green-100 text-green-700'
                          : status === 'expired'
                          ? 'bg-red-100 text-red-700'
                          : status === 'completed'
                          ? 'bg-blue-100 text-blue-700'
                          : status === 'inactive'
                          ? 'bg-yellow-100 text-yellow-700'
                          : 'bg-gray-100 text-gray-700'
                      }`}
                    >
                      {status}
                    </span>
                  )
                })()}
              </td>

              {/* Joined course group? */}
              <td className="p-3">
                {item.in_group ? (
                  <span className="rounded-full bg-green-100 px-2 py-1 text-xs font-medium text-green-700">
                    Yes
                  </span>
                ) : (
                  <div className="flex flex-col items-start gap-1">
                    <span className="rounded-full bg-red-100 px-2 py-1 text-xs font-medium text-red-700">
                      No
                    </span>
                    {onAddToGroup && (
                      <button
                        type="button"
                        disabled={addingId === item.id}
                        onClick={() => onAddToGroup(item.id)}
                        className="text-xs text-blue-600 hover:underline disabled:opacity-50"
                      >
                        {addingId === item.id
                          ? 'Adding...'
                          : item.group_id
                          ? '+ Add to group'
                          : '+ Create group & add'}
                      </button>
                    )}
                  </div>
                )}
              </td>

              {/* Actions */}
              <td className="p-3 text-right">
                <div className="flex gap-2 justify-end">
                  <Button
                    size="sm"
                    onClick={() =>
                      onView(item.id)
                    }
                  >
                    View
                  </Button>

                  {/* <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      onEdit(item.id)
                    }
                  >
                    Edit
                  </Button> */}

                  <Button
                    size="sm"
                    variant="danger"
                    onClick={() =>
                      onDelete(item.id)
                    }
                  >
                    Delete
                  </Button>
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

export default AdmissionTable