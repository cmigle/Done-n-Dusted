import { useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Search } from '@nsmr/pixelart-react'
import { users } from '../api/endpoints'
import type { UserRole } from '../api/types'
import { useAuth } from '../auth/AuthContext'
import { useToast } from '../components/toast'
import { ErrorNote, Field, Loading, Modal, PixelAvatar, Window } from '../components/ui'
import { USER_ROLE_INFO, formatDate } from '../lib/game'
import { useTitle } from '../lib/useTitle'

export function AdminUsersPage() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  const toast = useToast()
  const [search, setSearch] = useState('')
  const [page, setPage] = useState(0)
  const [viewing, setViewing] = useState<number | null>(null)
  useTitle('Admin')
  const list = useQuery({
    queryKey: ['users', search, page],
    queryFn: () => users.list({ username: search || undefined, page }),
    placeholderData: (previous) => previous,
  })

  const update = useMutation({
    mutationFn: ({ id, input }: { id: number; input: { role?: UserRole; enabled?: boolean } }) => users.update(id, input),
    onSuccess: async (u) => {
      await queryClient.invalidateQueries({ queryKey: ['users'] })
      toast('success', `${u.username}: ${USER_ROLE_INFO[u.role].toLowerCase()}, ${u.enabled ? 'active' : 'blocked'}`)
    },
    onError: (err) => toast('error', err.message),
  })

  return (
    <>
      <div className="page-head">
        <h1>Admin</h1>
        <p>User roles and account blocking. A blocked user is signed out on every device.</p>
      </div>
      <Window>
        <div className="row row--between admin-tools">
          <Field label="Search by username">
            {(p) => (
              <span className="input-icon">
                <Search size={20} aria-hidden="true" />
                <input
                  {...p}
                  className="input"
                  type="search"
                  value={search}
                  onChange={(e) => {
                    setSearch(e.target.value)
                    setPage(0)
                  }}
                />
              </span>
            )}
          </Field>
          {list.data && <span className="muted">Total: {list.data.totalElements}</span>}
        </div>
        {list.isPending && <Loading />}
        {list.isError && <ErrorNote error={list.error} />}
        {list.data && (
          <div className="table-wrap">
            <table className="table">
              <caption className="visually-hidden">Users</caption>
              <thead>
                <tr>
                  <th scope="col">User</th>
                  <th scope="col">Role</th>
                  <th scope="col">Active</th>
                  <th scope="col">Joined</th>
                </tr>
              </thead>
              <tbody>
                {list.data.content.map((u) => {
                  const self = u.id === user?.id
                  return (
                    <tr key={u.id}>
                      <td>
                        <button type="button" className="row link-button" aria-haspopup="dialog" onClick={() => setViewing(u.id)}>
                          <PixelAvatar name={u.username} size={32} /> {u.username}
                        </button>
                      </td>
                      <td>
                        <label>
                          <span className="visually-hidden">{u.username}'s role</span>
                          <select
                            className="select select--small"
                            value={u.role}
                            disabled={self}
                            onChange={(e) => update.mutate({ id: u.id, input: { role: e.target.value as UserRole } })}
                          >
                            <option value="USER">{USER_ROLE_INFO.USER}</option>
                            <option value="ADMIN">{USER_ROLE_INFO.ADMIN}</option>
                          </select>
                        </label>
                      </td>
                      <td>
                        <label className="choice">
                          <input
                            type="checkbox"
                            checked={u.enabled}
                            disabled={self}
                            onChange={(e) => update.mutate({ id: u.id, input: { enabled: e.target.checked } })}
                          />
                          <span className="visually-hidden">{u.username} active</span>
                          <span aria-hidden="true">{u.enabled ? 'Yes' : 'No'}</span>
                        </label>
                      </td>
                      <td>{formatDate(u.createdAt)}</td>
                    </tr>
                  )
                })}
              </tbody>
            </table>
          </div>
        )}
        {list.data && list.data.page.totalPages > 1 && (
          <nav className="pager" aria-label="Pages">
            <button type="button" className="btn btn--ghost btn--small" disabled={!list.data.links.prev} onClick={() => setPage((p) => p - 1)}>
              Previous
            </button>
            <span>
              {list.data.page.number + 1} / {list.data.page.totalPages}
            </span>
            <button type="button" className="btn btn--ghost btn--small" disabled={!list.data.links.next} onClick={() => setPage((p) => p + 1)}>
              Next
            </button>
          </nav>
        )}
      </Window>
      {viewing !== null && <UserModal userId={viewing} onClose={() => setViewing(null)} />}
    </>
  )
}

/** One account, loaded fresh by its ID (GET /users/{id}). */
function UserModal({ userId, onClose }: { userId: number; onClose: () => void }) {
  const user = useQuery({ queryKey: ['users', { id: userId }], queryFn: () => users.get(userId) })
  const u = user.data
  return (
    <Modal open onClose={onClose} title={u ? u.username : 'User'}>
      {user.isPending && <Loading />}
      {user.isError && <ErrorNote error={user.error} />}
      {u && (
        <div className="row">
          <PixelAvatar name={u.username} size={64} />
          <dl className="facts">
            <div>
              <dt>ID</dt>
              <dd>{u.id}</dd>
            </div>
            <div>
              <dt>Role</dt>
              <dd>{USER_ROLE_INFO[u.role]}</dd>
            </div>
            <div>
              <dt>Account</dt>
              <dd>{u.enabled ? 'Active' : 'Blocked'}</dd>
            </div>
            <div>
              <dt>Joined</dt>
              <dd>{formatDate(u.createdAt)}</dd>
            </div>
          </dl>
        </div>
      )}
    </Modal>
  )
}
