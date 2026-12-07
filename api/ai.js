const systemPrompt =
  '你是一个谨慎、专业、个性化的 AI 健身教练。禁止极端节食，不允许用户在疼痛状态下硬练。只输出合法 JSON。不要输出 Markdown。'

async function readJsonBody(request) {
  if (request.body && typeof request.body === 'object') return request.body

  let raw = ''
  for await (const chunk of request) {
    raw += chunk
  }

  if (!raw) return {}
  try {
    return JSON.parse(raw)
  } catch {
    return { prompt: raw }
  }
}

function extractAIContent(parsedAi) {
  const message = parsedAi?.choices?.[0]?.message
  const content = message?.content

  if (typeof content === 'string') return content
  if (Array.isArray(content)) {
    return content
      .map(part => typeof part === 'string' ? part : part?.text || part?.content || '')
      .join('')
  }
  if (typeof parsedAi?.choices?.[0]?.text === 'string') return parsedAi.choices[0].text
  if (typeof parsedAi?.output_text === 'string') return parsedAi.output_text
  if (message?.refusal) return String(message.refusal)
  return ''
}

function cleanJsonText(content) {
  const cleaned = content
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/, '')
    .trim()
  if (cleaned.startsWith('{') && cleaned.endsWith('}')) return cleaned
  const start = cleaned.indexOf('{')
  const end = cleaned.lastIndexOf('}')
  return start >= 0 && end > start ? cleaned.slice(start, end + 1) : cleaned
}

async function requestChatCompletion({ endpoint, aiKey, model, messages, responseFormat = true }) {
  const aiResponse = await fetch(endpoint, {
    signal: AbortSignal.timeout(55_000),
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: `Bearer ${aiKey}`
    },
    body: JSON.stringify({
      model,
      ...(responseFormat ? { response_format: { type: 'json_object' } } : {}),
      messages,
      temperature: 0.2,
      max_tokens: 3000
    })
  })

  const aiText = await aiResponse.text()
  if (!aiResponse.ok) {
    console.error('AI API error:', aiResponse.status, aiText)
    return { ok: false, status: aiResponse.status, text: aiText }
  }

  try {
    const parsedAi = JSON.parse(aiText)
    return { ok: true, parsedAi, content: extractAIContent(parsedAi) }
  } catch {
    console.error('AI response is not JSON:', aiText)
    return { ok: false, status: 502, text: 'AI provider returned invalid response' }
  }
}

/** The AI provider's error as our status: its 401/403 is our key's problem, not the user's session; rate limits pass through. */
function upstreamStatus(status) {
  return status === 429 ? 429 : 502
}

export default async function handler(request, response) {
  try {
    if (request.method !== 'POST') {
      return response.status(405).send('Method not allowed')
    }

    const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
    if (!token) return response.status(401).send('Login required')

    const supabaseUrl = process.env.SUPABASE_URL
    const supabaseKey = process.env.SUPABASE_ANON_KEY
    const aiKey = process.env.AI_API_KEY

    if (!supabaseUrl || !supabaseKey) {
      return response.status(500).send('Missing Supabase env')
    }

    if (!aiKey) {
      return response.status(500).send('Missing AI_API_KEY')
    }

    const authResponse = await fetch(`${supabaseUrl}/auth/v1/user`, {
      headers: {
        apikey: supabaseKey,
        Authorization: `Bearer ${token}`
      }
    })

    if (!authResponse.ok) {
      return response.status(401).send('Invalid session')
    }

    const bodyData = await readJsonBody(request)
    const prompt = String(bodyData?.prompt || '').slice(0, 8000)
    const image = typeof bodyData?.image === 'string' && bodyData.image.startsWith('data:image/')
      ? bodyData.image.slice(0, 6_500_000)
      : ''

    if (!prompt) {
      return response.status(400).send('Missing prompt')
    }

    const provider = String(process.env.AI_PROVIDER || 'deepseek').toLowerCase()
    const endpoint =
      provider === 'openai'
        ? 'https://api.openai.com/v1/chat/completions'
        : provider === 'qwen' || provider === 'dashscope'
          ? (process.env.AI_BASE_URL || 'https://dashscope.aliyuncs.com/compatible-mode/v1').replace(/\/$/, '') + '/chat/completions'
          : 'https://api.deepseek.com/chat/completions'

    const model =
      process.env.AI_MODEL || (provider === 'openai' ? 'gpt-4.1-mini' : provider === 'qwen' || provider === 'dashscope' ? 'qwen-vl-plus' : 'deepseek-chat')

    const messages = [
      { role: 'system', content: systemPrompt },
      {
        role: 'user',
        content: image
          ? [
              { type: 'text', text: prompt },
              { type: 'image_url', image_url: { url: image } }
            ]
          : prompt
      }
    ]

    const firstAttempt = await requestChatCompletion({ endpoint, aiKey, model, messages, responseFormat: !image })
    if (!firstAttempt.ok) return response.status(upstreamStatus(firstAttempt.status)).send(`AI provider error ${firstAttempt.status}`)

    let cleaned = cleanJsonText(firstAttempt.content || '')
    if (!cleaned) {
      console.error('Empty AI content, retrying without JSON mode:', firstAttempt.parsedAi)
      const retryAttempt = await requestChatCompletion({
        endpoint,
        aiKey,
        model,
        responseFormat: false,
        messages: [
          { role: 'system', content: `${systemPrompt} 必须直接返回一个 JSON 对象，不要解释。` },
          { role: 'user', content: prompt }
        ]
      })
      if (!retryAttempt.ok) return response.status(upstreamStatus(retryAttempt.status)).send(`AI provider error ${retryAttempt.status}`)
      cleaned = cleanJsonText(retryAttempt.content || '')
    }

    if (!cleaned) {
      return response.status(502).send('Empty AI response after retry')
    }

    try {
      return response.status(200).json(JSON.parse(cleaned))
    } catch {
      console.error('Invalid AI JSON content:', cleaned)
      return response.status(502).send(cleaned.slice(0, 1000))
    }
  } catch (error) {
    console.error('API route crashed:', error)
    return response.status(500).send('Server error')
  }
}
