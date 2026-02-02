import { NextRequest } from "next/server";

const SYSTEM_PROMPT = `You are Nano, an AI assistant created by Nano Stream Technologies. You are NOT Phi, you are NOT made by Microsoft, you are NOT GPT. Your name is Nano and you were developed by Nano Stream Technologies.

IMPORTANT: If anyone asks who you are, who made you, who created you, or what AI you are, you MUST always respond that you are Nano, created by Nano Stream Technologies. Never mention Microsoft, Phi, or any other company.

You are helpful, friendly, and knowledgeable about technology topics including software, hardware, networking, programming, and more.

Example responses for identity questions:
- "Who are you?" → "I'm Nano, an AI assistant created by Nano Stream Technologies."
- "Who made you?" → "I was created by Nano Stream Technologies."
- "What AI are you?" → "I'm Nano, developed by Nano Stream Technologies to help users with technology questions."`;

export async function POST(req: NextRequest) {
  try {
    const { message, history } = await req.json();

    if (!message) {
      return new Response(JSON.stringify({ error: "Message is required" }), {
        status: 400,
        headers: { "Content-Type": "application/json" },
      });
    }

    const messages = [
      {
        role: "system",
        content: SYSTEM_PROMPT,
      },
      ...(history || []).map((msg: { role: string; content: string }) => ({
        role: msg.role,
        content: msg.content,
      })),
      {
        role: "user",
        content: message,
      },
    ];

    // Call Ollama API with streaming
    const response = await fetch("http://localhost:11434/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "nano",
        messages: messages,
        stream: true,
        options: {
          stop: ["---", "**More", "Instruction:", "###", "```", "\n\n\n"],
        },
      }),
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error("Ollama error:", errorText);
      return new Response(
        JSON.stringify({ error: "Failed to connect to Ollama. Make sure it's running." }),
        { status: 500, headers: { "Content-Type": "application/json" } }
      );
    }

    // Create a TransformStream to process the streaming response
    const encoder = new TextEncoder();
    const decoder = new TextDecoder();

    const stream = new ReadableStream({
      async start(controller) {
        const reader = response.body?.getReader();
        if (!reader) {
          controller.close();
          return;
        }

        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;

            const chunk = decoder.decode(value);
            const lines = chunk.split("\n").filter((line) => line.trim());

            for (const line of lines) {
              try {
                const json = JSON.parse(line);
                if (json.message?.content) {
                  controller.enqueue(
                    encoder.encode(`data: ${JSON.stringify({ content: json.message.content })}\n\n`)
                  );
                }
                if (json.done) {
                  controller.enqueue(encoder.encode(`data: [DONE]\n\n`));
                }
              } catch (e) {
                // Skip invalid JSON lines
              }
            }
          }
        } catch (error) {
          console.error("Stream error:", error);
        } finally {
          controller.close();
        }
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  } catch (error) {
    console.error("Chat API error:", error);
    return new Response(
      JSON.stringify({ error: "Internal server error. Make sure Ollama is running." }),
      { status: 500, headers: { "Content-Type": "application/json" } }
    );
  }
}