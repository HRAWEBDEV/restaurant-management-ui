import { expect, test } from 'vitest'
import { render, screen } from '@testing-library/react'
import Home from '../[lang]/page'

test('Home renders heading', async () => {
  const params = Promise.resolve({ lang: 'fa' })
  const searchParams = Promise.resolve({})
  const page = await Home({ params, searchParams })
  render(page)
  expect(screen.getByRole('heading', { level: 1 })).toBeDefined()
})
