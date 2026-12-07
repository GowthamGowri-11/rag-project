import React, { useState, useEffect } from 'react';
import { 
  MessageSquare, 
  Layers, 
  RefreshCw, 
  Plus, 
  Compass
} from 'lucide-react';
import LandingPage from './components/LandingPage';
import ChatInterface from './components/ChatInterface';
import KnowledgeHub from './components/KnowledgeHub';
import { fetchHealth, fetchDomains, fetchDocuments } from './services/api';

export default function App() {
  const [activeTab, setActiveTab] = useState('overview'); // 'overview' | 'chat' | 'hub'
  const [health, setHealth] = useState(null);
  const [domains, setDomains] = useState([]);
  const [documents, setDocuments] = useState([]);
  const [loading, setLoading] = useState(true);
  const [prefilledPrompt, setPrefilledPrompt] = useState('');
  const [isRefreshing, setIsRefreshing] = useState(false);

  const loadData = async () => {
    try {
      const [h, doms, docs] = await Promise.allSettled([
        fetchHealth(),
        fetchDomains(),
        fetchDocuments()
      ]);
      if (h.status === 'fulfilled' && h.value) setHealth(h.value);
      if (doms.status === 'fulfilled' && Array.isArray(doms.value)) setDomains(doms.value);
      if (docs.status === 'fulfilled' && Array.isArray(docs.value)) setDocuments(docs.value);
    } catch (err) {
      console.warn('Data sync notice:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
    const interval = setInterval(loadData, 20000);
    return () => clearInterval(interval);
  }, []);

  const handleRefresh = async () => {
    setIsRefreshing(true);
    const startedAt = Date.now();
    try {
      await loadData();
    } finally {
      // Keep spin visible briefly so the click always feels responsive
      const elapsed = Date.now() - startedAt;
      const minSpinMs = 700;
      if (elapsed < minSpinMs) {
        await new Promise((resolve) => setTimeout(resolve, minSpinMs - elapsed));
      }
      setIsRefreshing(false);
    }
  };

  const handleNewChat = () => {
    setPrefilledPrompt('');
    setActiveTab('chat');
  };

  return (
    <div className={`app-shell ${activeTab === 'chat' ? 'chat-active' : ''}`}>
      {/* Top Sleek Navigation Bar */}
      <header className="navbar">
        {/* Left: Brand Identity */}
        <div className="nav-brand" onClick={() => setActiveTab('overview')}>
          <img src="/atlyx-logo.png?v=3" alt="ATLYX AI" className="nav-brand-img" />
        </div>

        {/* Center: Navigation Control */}
        <nav className="nav-menu">
          <button
            className={`nav-item ${activeTab === 'overview' ? 'active' : ''}`}
            onClick={() => setActiveTab('overview')}
          >
            <Compass size={14} />
            <span>Home</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'chat' ? 'active' : ''}`}
            onClick={() => setActiveTab('chat')}
          >
            <MessageSquare size={14} />
            <span>AI Chat</span>
          </button>

          <button
            className={`nav-item ${activeTab === 'hub' ? 'active' : ''}`}
            onClick={() => setActiveTab('hub')}
          >
            <Layers size={14} />
            <span>Knowledge Hub ({documents.length})</span>
          </button>
        </nav>

        {/* Right: Refresh + New Query only */}
        <div className="nav-actions">
          <button
            type="button"
            className={`btn-icon-subtle nav-refresh-btn ${isRefreshing ? 'is-refreshing' : ''}`}
            onClick={handleRefresh}
            disabled={isRefreshing}
            title="Refresh health & knowledge data"
            aria-label="Refresh"
          >
            <span className={`nav-refresh-icon ${isRefreshing ? 'spin' : ''}`} aria-hidden="true">
              <RefreshCw size={13} />
            </span>
            <span>Refresh</span>
          </button>

          <button
            className="btn-atlyx-primary"
            style={{ padding: '6px 14px', fontSize: '0.8125rem' }}
            onClick={handleNewChat}
          >
            <Plus size={14} />
            <span>New Query</span>
          </button>
        </div>
      </header>

      {/* Main View Area */}
      <main className={`main-content ${activeTab === 'chat' ? 'main-content--chat' : ''}`}>
        {activeTab === 'overview' && (
          <LandingPage
            domains={domains}
            documents={documents}
            health={health}
            onNavigate={(tab) => setActiveTab(tab)}
          />
        )}

        {/* Keep chat mounted so conversation survives Home / Hub navigation */}
        <div className={activeTab === 'chat' ? 'chat-panel chat-panel--visible' : 'chat-panel chat-panel--hidden'}>
          <ChatInterface
            domains={domains}
            initialPrompt={prefilledPrompt}
            health={health}
          />
        </div>

        {activeTab === 'hub' && (
          <KnowledgeHub
            domains={domains}
            documents={documents}
            onRefresh={loadData}
          />
        )}
      </main>
    </div>
  );
}
