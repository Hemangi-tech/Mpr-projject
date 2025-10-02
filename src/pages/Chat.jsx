// src/pages/Chat.jsx
import React, { useState, useRef, useEffect } from "react";

const Chat = () => {
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState(null);
  const chatEndRef = useRef(null);

  useEffect(() => {
    chatEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages, loading]);

  const sendMessage = async () => {
    if (!input.trim()) return;
    setErrorMsg(null);

    const userMessage = { sender: "user", text: input.trim() };
    setMessages(prev => [...prev, userMessage]);
    setInput("");
    setLoading(true);

    try {
      const resp = await fetch("http://localhost:5000/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ message: userMessage.text }),
      });

      // If non-OK, try to parse body for debug message
      const data = await resp.json().catch(() => ({}));

      // If server returned an error field, show it but still handle reply fallback
      if (!resp.ok) {
        // show server-provided details if available
        const details = data?.details || data?.error || JSON.stringify(data);
        setErrorMsg(`Server error: ${details}`);
      }

      const botText = data?.reply || (data?.error ? `Error: ${data.error}` : "Sorry, I couldn't generate a response.");
      const botMessage = { sender: "bot", text: botText };
      setMessages(prev => [...prev, botMessage]);
    } catch (err) {
      console.error('Chat fetch error:', err);
      setMessages(prev => [...prev, { sender: 'bot', text: 'Error connecting to server.' }]);
      setErrorMsg('Network error: could not reach backend.');
    } finally {
      setLoading(false);
    }
  };

  const handleKeyPress = (e) => {
    if (e.key === 'Enter') sendMessage();
  };

  return (
    <div className="max-w-2xl mx-auto p-4">
      <h2 className="text-xl font-semibold mb-3">StudySphere Chat</h2>

      <div className="border border-gray-300 rounded-lg p-4 h-96 overflow-y-auto mb-2 bg-white">
        {messages.length === 0 && !loading && <p className="text-gray-400">Say hi — ask a question to start.</p>}
        {messages.map((msg, idx) => (
          <div key={idx} className={`mb-3 flex ${msg.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <span className={`inline-block px-4 py-2 rounded-lg max-w-[80%] ${msg.sender === 'user' ? 'bg-blue-500 text-white' : 'bg-gray-100 text-black'}`}>
              {msg.text}
            </span>
          </div>
        ))}

        {loading && (
          <div className="mb-2 text-sm text-gray-500">Bot is typing...</div>
        )}

        <div ref={chatEndRef} />
      </div>

      {errorMsg && <div className="text-red-600 mb-2">{errorMsg}</div>}

      <div className="flex gap-2">
        <input
          type="text"
          value={input}
          onChange={(e) => setInput(e.target.value)}
          onKeyPress={handleKeyPress}
          placeholder="Type your message..."
          className="flex-1 border border-gray-300 rounded-lg p-2"
        />
        <button onClick={sendMessage} className="bg-blue-500 text-white px-4 py-2 rounded-lg">
          Send
        </button>
      </div>
    </div>
  );
};

export default Chat;
