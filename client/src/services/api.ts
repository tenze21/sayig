import { API_BASE_URL } from '../config/constants'
import type { ApiValidationIssue } from '../types'

export async function request<T>(path: string, options: RequestInit = {}) {
  const response = await fetch(`${API_BASE_URL}${path}`, options)
  const contentType = response.headers.get('content-type') ?? ''
  const data = contentType.includes('application/json') ? await response.json() : null

  if (!response.ok) {
    throw new Error(formatApiError(data))
  }

  return data as T
}

export async function authRequest<T>(path: string, token: string, options: RequestInit = {}) {
  return request<T>(path, {
    ...options,
    headers: {
      ...(options.headers ?? {}),
      authorization: `Bearer ${token}`,
    },
  })
}

function formatApiError(data: unknown) {
  if (!data || typeof data !== 'object') return 'Something went wrong. Please try again.'

  const payload = data as { message?: string; errors?: ApiValidationIssue[] }
  if (Array.isArray(payload.errors) && payload.errors.length > 0) {
    const fields = payload.errors
      .map((issue) => formatValidationIssue(issue))
      .filter(Boolean)

    if (fields.length > 0) return fields.join(' ')
  }

  return payload.message ?? 'Something went wrong. Please try again.'
}

function formatValidationIssue(issue: ApiValidationIssue) {
  const fieldName = issue.path?.length ? formatFieldName(String(issue.path[issue.path.length - 1])) : ''
  const message = issue.message?.trim()

  if (fieldName && message) return `${fieldName}: ${message}`
  if (fieldName) return `${fieldName} needs attention.`
  return message ?? ''
}

function formatFieldName(value: string) {
  return value
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .replace(/[_-]+/g, ' ')
    .replace(/\b\w/g, (letter) => letter.toUpperCase())
}

