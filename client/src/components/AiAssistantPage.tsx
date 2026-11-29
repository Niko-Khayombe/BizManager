import { useState, type FormEvent } from 'react'
import { isAxiosError } from 'axios'
import { Bot, Send, Sparkles, User, Loader2 } from 'lucide-react'
import { api } from '../lib/api'

interface AiAssistantPageProps {
  businessId: string
  currency: string
}

interface ChatMessage {
  role: 'user' | 'assistant'
  content: string
}

const suggestions = [
  'How is my business performing this month?',
  'What are my biggest expenses?',
  'How can I improve my profitability?',
  'Which products need restocking?',
]

export default function AiAssistantPage({
  businessId,
  currency,
}: AiAssistantPageProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([])
  const [message, setMessage] = useState('')
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState('')

  async function sendMessage(text: string) {
    const question = text.trim()

    if (!question || loading) return

    setMessages((current) => [
      ...current,
      { role: 'user', content: question },
    ])
    setMessage('')
    setError('')
    setLoading(true)

    try {
      const response = await api.post<{
        answer: string
        period: { fromDate: string; toDate: string }
        currency: string
      }>(`/businesses/${businessId}/ai/chat`, {
        message: question,
      })

      setMessages((current) => [
        ...current,
        {
          role: 'assistant',
          content: response.data.answer || 'I could not generate an answer. Please try again.',
        },
      ])
    } catch (err) {
      let errorMessage = 'The AI assistant could not respond. Please try again.'

      if (isAxiosError<{ message?: string | string[] }>(err)) {
        const serverMessage = err.response?.data?.message

        if (Array.isArray(serverMessage)) {
          errorMessage = serverMessage.join(', ')
        } else if (serverMessage) {
          errorMessage = serverMessage
        }
      }

      setError(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    void sendMessage(message)
  }

  return (
    <div className="mx-auto max-w-5xl">
      <div className="mb-6 rounded-2xl bg-gradient-to-r from-blue-700 to-indigo-700 p-6 text-white shadow-sm sm:p-8">
        <div className="flex items-center gap-3">
          <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-white/15">
            <Sparkles size={25} />
          </div>
          <div>
            <h3 className="text-xl font-bold">BizManager AI Assistant</h3>
            <p className="mt-1 text-sm text-blue-100">
              Your intelligent business analysis companion
            </p>
          </div>
        </div>
        <p className="mt-5 max-w-2xl text-sm leading-6 text-blue-50">
          Ask questions about your business performance, finances, expenses
          and inventory. I'll use your available business records to help you
          make informed decisions.
        </p>
        <p className="mt-3 text-xs text-blue-200">
          Currency: {currency} · Read-only access to business data
        </p>
      </div>

      <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-sm">
        <div className="flex items-center gap-3 border-b border-slate-100 px-5 py-4">
          <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
            <Bot size={21} />
          </div>
          <div>
            <h4 className="text-sm font-bold text-slate-900">Business Assistant</h4>
            <p className="text-xs text-emerald-600">Ready to help</p>
          </div>
        </div>

        <div className="min-h-[360px] space-y-5 p-5 sm:p-7">
          {messages.length === 0 && (
            <div className="py-8 text-center">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-blue-50 text-blue-600">
                <Bot size={30} />
              </div>
              <h4 className="mt-4 font-semibold text-slate-900">
                What would you like to know?
              </h4>
              <p className="mx-auto mt-2 max-w-md text-sm text-slate-500">
                Ask me a question or choose one of the suggestions below.
              </p>

              <div className="mx-auto mt-6 grid max-w-2xl gap-2 sm:grid-cols-2">
                {suggestions.map((suggestion) => (
                  <button
                    key={suggestion}
                    type="button"
                    disabled={loading}
                    onClick={() => void sendMessage(suggestion)}
                    className="rounded-xl border border-slate-200 p-3 text-left text-sm text-slate-600 transition hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 disabled:opacity-50"
                  >
                    {suggestion}
                  </button>
                ))}
              </div>
            </div>
          )}

          {messages.map((item, index) => (
            <div
              key={`${item.role}-${index}`}
              className={`flex gap-3 ${item.role === 'user' ? 'justify-end' : 'justify-start'}`}
            >
              {item.role === 'assistant' && (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Bot size={19} />
                </div>
              )}

              <div
                className={`max-w-[85%] whitespace-pre-wrap rounded-2xl px-4 py-3 text-sm leading-6 ${
                  item.role === 'user'
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-100 text-slate-700'
                }`}
              >
                {item.content}
              </div>

              {item.role === 'user' && (
                <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-slate-100 text-slate-600">
                  <User size={18} />
                </div>
              )}
            </div>
          ))}

          {loading && (
            <div className="flex items-center gap-3 text-sm text-slate-500">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                <Bot size={19} />
              </div>
              <span className="flex items-center gap-2">
                <Loader2 size={15} className="animate-spin" />
                Analysing your business data...
              </span>
            </div>
          )}

          {error && (
            <div role="alert" className="rounded-xl border border-rose-200 bg-rose-50 p-3 text-sm text-rose-700">
              {error}
            </div>
          )}
        </div>

        <form onSubmit={handleSubmit} className="border-t border-slate-100 bg-slate-50 p-4 sm:p-5">
          <div className="flex items-end gap-3 rounded-xl border border-slate-200 bg-white p-2 focus-within:border-blue-400 focus-within:ring-2 focus-within:ring-blue-100">
            <textarea
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              onKeyDown={(event) => {
                if (event.key === 'Enter' && !event.shiftKey) {
                  event.preventDefault()
                  void sendMessage(message)
                }
              }}
              rows={2}
              maxLength={2000}
              placeholder="Ask anything about your business..."
              disabled={loading}
              className="max-h-32 min-h-[48px] flex-1 resize-y bg-transparent px-2 py-2 text-sm text-slate-700 outline-none placeholder:text-slate-400 disabled:opacity-50"
            />
            <button
              type="submit"
              disabled={loading || !message.trim()}
              aria-label="Send message"
              className="mb-1 flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-blue-600 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Send size={17} />
            </button>
          </div>
          <p className="mt-2 text-[11px] text-slate-400">
            AI responses may contain mistakes. Verify important financial decisions against your records.
          </p>
        </form>
      </div>
    </div>
  )
}
