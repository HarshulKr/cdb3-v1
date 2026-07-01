import React, { useState, useEffect, useRef } from 'react';
import { Network, HelpCircle, Activity, Info, Search, AlertCircle } from 'lucide-react';
import { apiClient } from '../../lib/apiClient';
import { useApi } from '../../hooks/useApi';
import GlassCard from '../ui/GlassCard';
import Tabs from '../ui/Tabs';
import Button from '../ui/Button';
import EmptyState from '../ui/EmptyState';

export function CocktailNetworkPreview({ defaultCocktailId = '100003' }) {
  const [activeTab, setActiveTab] = useState('cocktail');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedNode, setSelectedNode] = useState(null);
  
  // Graph data states
  const [graphData, setGraphData] = useState({ nodes: [], links: [] });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);

  // Canvas Refs & Simulation States
  const canvasRef = useRef(null);
  const animationFrameRef = useRef(null);
  const nodesRef = useRef([]);
  const linksRef = useRef([]);
  const draggedNodeRef = useRef(null);
  const mousePosRef = useRef({ x: 0, y: 0 });
  const abortControllerRef = useRef(null);

  // 1. Fetch graph data based on tab and focal entity
  const fetchGraph = async (focalEntity = null) => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    const controller = new AbortController();
    abortControllerRef.current = controller;

    setLoading(true);
    setError(null);
    setSelectedNode(null);
    
    try {
      let endpoint = '';
      if (activeTab === 'cocktail') {
        const id = focalEntity || defaultCocktailId || '100003';
        endpoint = `/network/cocktail/${id}`;
      } else if (activeTab === 'ingredient') {
        const name = focalEntity || 'Vodka';
        endpoint = `/network/ingredient/${encodeURIComponent(name)}`;
      } else if (activeTab === 'flavour') {
        const name = focalEntity || 'Ethanol';
        endpoint = `/network/flavour/${encodeURIComponent(name)}`;
      }

      const data = await apiClient.get(endpoint, {
        signal: controller.signal
      });

      if (controller.signal.aborted) return;
      
      const rawNodes = data && Array.isArray(data.nodes) ? data.nodes : [];
      const rawLinks = data && Array.isArray(data.links) ? data.links : [];
      
      // Initialize node coordinates randomly near center
      const width = 450;
      const height = 300;
      const initializedNodes = rawNodes.map((node, index) => {
        // Center the focal node (first node)
        const isFocal = index === 0;
        return {
          ...node,
          x: isFocal ? width / 2 : width / 2 + (Math.random() - 0.5) * 120,
          y: isFocal ? height / 2 : height / 2 + (Math.random() - 0.5) * 120,
          vx: 0,
          vy: 0,
          radius: node.val ? Math.max(node.val, 6) : 8
        };
      });

      nodesRef.current = initializedNodes;
      linksRef.current = rawLinks;
      setGraphData({ nodes: initializedNodes, links: rawLinks });
      
      // Set focal node as selected by default
      if (initializedNodes.length > 0) {
        setSelectedNode(initializedNodes[0]);
      }
    } catch (err) {
      if (err.name === 'AbortError') return;
      setError(err.message || 'Failed to compile network preview');
      nodesRef.current = [];
      linksRef.current = [];
      setGraphData({ nodes: [], links: [] });
    } finally {
      if (!controller.signal.aborted) {
        setLoading(false);
      }
    }
  };

  // Trigger fetch when tab shifts
  useEffect(() => {
    setSearchQuery('');
    fetchGraph();
  }, [activeTab]);

  // 2. Physics Simulation Loop
  useEffect(() => {
    if (loading || error || graphData.nodes.length === 0) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const width = canvas.width;
    const height = canvas.height;

    const runSimulation = () => {
      const nodes = nodesRef.current;
      const links = linksRef.current;

      // Reset forces
      nodes.forEach(n => {
        n.fx = 0;
        n.fy = 0;
      });

      // A. Charge / Repulsion force (push all nodes away from each other)
      for (let i = 0; i < nodes.length; i++) {
        const n1 = nodes[i];
        for (let j = i + 1; j < nodes.length; j++) {
          const n2 = nodes[j];
          const dx = n2.x - n1.x;
          const dy = n2.y - n1.y;
          const distSq = dx * dx + dy * dy + 0.1;
          const dist = Math.sqrt(distSq);

          if (dist < 150) {
            const force = (150 - dist) * 0.05;
            const fx = (dx / dist) * force;
            const fy = (dy / dist) * force;
            n1.fx -= fx;
            n1.fy -= fy;
            n2.fx += fx;
            n2.fy += fy;
          }
        }
      }

      // B. Spring / Attraction force along links
      links.forEach(link => {
        const sourceNode = nodes.find(n => n.id === link.source || n.id === link.source.id);
        const targetNode = nodes.find(n => n.id === link.target || n.id === link.target.id);

        if (sourceNode && targetNode) {
          const dx = targetNode.x - sourceNode.x;
          const dy = targetNode.y - sourceNode.y;
          const dist = Math.sqrt(dx * dx + dy * dy) || 0.1;
          const desiredDist = 70;
          const force = (dist - desiredDist) * 0.03;
          
          const fx = (dx / dist) * force;
          const fy = (dy / dist) * force;

          sourceNode.fx += fx;
          sourceNode.fy += fy;
          targetNode.fx -= fx;
          targetNode.fy -= fy;
        }
      });

      // C. Center Gravity force (keep the graph centered on canvas)
      const centerX = width / 2;
      const centerY = height / 2;
      nodes.forEach(n => {
        const dx = centerX - n.x;
        const dy = centerY - n.y;
        n.fx += dx * 0.008;
        n.fy += dy * 0.008;
      });

      // D. Integrate velocity & apply drag/damping
      nodes.forEach(n => {
        if (n === draggedNodeRef.current) {
          n.x = mousePosRef.current.x;
          n.y = mousePosRef.current.y;
          n.vx = 0;
          n.vy = 0;
        } else {
          n.vx = (n.vx + n.fx) * 0.75;
          n.vy = (n.vy + n.fy) * 0.75;
          n.x += n.vx;
          n.y += n.vy;

          // Enforce canvas borders bounding box
          n.x = Math.max(n.radius, Math.min(width - n.radius, n.x));
          n.y = Math.max(n.radius, Math.min(height - n.radius, n.y));
        }
      });

      // E. Draw Canvas
      ctx.clearRect(0, 0, width, height);

      // Draw links
      ctx.strokeStyle = isDarkTheme() ? '#3f3f46' : '#e4e4e7';
      ctx.lineWidth = 1.5;
      links.forEach(link => {
        const sourceNode = nodes.find(n => n.id === link.source || n.id === link.source.id);
        const targetNode = nodes.find(n => n.id === link.target || n.id === link.target.id);
        if (sourceNode && targetNode) {
          ctx.beginPath();
          ctx.moveTo(sourceNode.x, sourceNode.y);
          ctx.lineTo(targetNode.x, targetNode.y);
          ctx.stroke();
        }
      });

      // Draw nodes
      nodes.forEach(n => {
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.radius, 0, 2 * Math.PI);
        
        // Node Type Colors: Cocktail (red), Ingredient (green), Compound (blue)
        if (n.type === 'cocktail') {
          ctx.fillStyle = '#D9453E';
        } else if (n.type === 'ingredient') {
          ctx.fillStyle = '#2FAE6B';
        } else {
          ctx.fillStyle = '#3B82C4';
        }

        // Highlight selected node
        if (selectedNode && n.id === selectedNode.id) {
          ctx.strokeStyle = '#20180F';
          ctx.lineWidth = 3;
          ctx.stroke();
        }
        
        ctx.fill();

        // Node Text Labels
        ctx.fillStyle = isDarkTheme() ? '#f4f4f5' : '#20180F';
        ctx.font = 'bold 9px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(n.name, n.x, n.y - n.radius - 4);
      });

      animationFrameRef.current = requestAnimationFrame(runSimulation);
    };

    animationFrameRef.current = requestAnimationFrame(runSimulation);

    return () => {
      if (animationFrameRef.current) cancelAnimationFrame(animationFrameRef.current);
    };
  }, [graphData, selectedNode]);

  // Utility checking dark theme class
  const isDarkTheme = () => document.documentElement.classList.contains('dark');

  // 3. Mouse Interaction Handlers
  const handleMouseDown = (e) => {
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    
    // Find clicked node
    const clickedNode = nodesRef.current.find(n => {
      const dx = n.x - mouseX;
      const dy = n.y - mouseY;
      return Math.sqrt(dx * dx + dy * dy) < n.radius + 10;
    });

    if (clickedNode) {
      draggedNodeRef.current = clickedNode;
      setSelectedNode(clickedNode);
      mousePosRef.current = { x: mouseX, y: mouseY };
    }
  };

  const handleMouseMove = (e) => {
    if (!draggedNodeRef.current) return;
    const rect = canvasRef.current.getBoundingClientRect();
    const mouseX = e.clientX - rect.left;
    const mouseY = e.clientY - rect.top;
    mousePosRef.current = { x: mouseX, y: mouseY };
  };

  const handleMouseUp = () => {
    draggedNodeRef.current = null;
  };

  // Node Selection helper from panels
  const selectNodeById = (nodeId) => {
    const node = nodesRef.current.find(n => n.id === nodeId);
    if (node) {
      setSelectedNode(node);
    }
  };

  // 4. Counts Statistics Calculation
  const getNetworkStatistics = () => {
    const nodes = graphData.nodes || [];
    return {
      cocktails: nodes.filter(n => n.type === 'cocktail').length,
      ingredients: nodes.filter(n => n.type === 'ingredient').length,
      compounds: nodes.filter(n => n.type === 'compound').length
    };
  };

  // Get selected node connections
  const getConnections = () => {
    if (!selectedNode) return [];
    return graphData.links
      .filter(l => l.source === selectedNode.id || l.target === selectedNode.id)
      .map(l => {
        const otherId = l.source === selectedNode.id ? l.target : l.source;
        return graphData.nodes.find(n => n.id === otherId);
      })
      .filter(Boolean);
  };

  const stats = getNetworkStatistics();
  const connections = getConnections();

  const tabs = [
    { id: 'cocktail', label: 'Cocktails' },
    { id: 'ingredient', label: 'Ingredients' },
    { id: 'flavour', label: 'Flavours (Soon)', disabled: true }
  ];

  return (
    <section className="py-12 max-w-6xl mx-auto px-6" id="cocktail-network-preview">
      <div className="flex items-center gap-2.5 mb-2">
        <Network className="text-accent-coral" size={24} />
        <h2 className="text-2xl md:text-3xl font-extrabold text-ink dark:text-zinc-100">
          Explore Cocktail Network
        </h2>
      </div>
      <p className="text-xs text-ink-muted dark:text-zinc-400 mb-8 leading-relaxed max-w-xl">
        Hover and drag elements on the graph canvas. Highlight connections between recipes and flavors.
      </p>

      <GlassCard className="p-5 md:p-7 border border-white/50 dark:border-zinc-800/80">
        <div className="flex flex-col lg:flex-row gap-6">
          
          {/* Left Block: Force-directed Graph Canvas */}
          <div className="flex-1 flex flex-col gap-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <Tabs
                tabs={tabs}
                activeTab={activeTab}
                onChange={(tab) => setActiveTab(tab)}
              />

              {/* Entity Search within network scope */}
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder={activeTab === 'cocktail' ? 'Search ID (e.g. 100003)' : 'Search Name (e.g. Lime)'}
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="px-3.5 py-1.5 text-xs rounded-xl bg-white/40 dark:bg-zinc-800/30 border border-zinc-200 dark:border-zinc-700/60 focus:outline-none focus:ring-1 focus:ring-accent-coral/30 text-ink dark:text-zinc-200"
                />
                <Button variant="secondary" onClick={() => fetchGraph(searchQuery)} className="py-1.5 px-4 text-xs">
                  Load
                </Button>
              </div>
            </div>

            {/* Force directed Canvas wrapper */}
            <div className="relative w-full h-[320px] bg-zinc-950 rounded-2xl overflow-hidden border border-zinc-900 shadow-inner flex items-center justify-center">
              
              {loading && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-10">
                  <div className="flex flex-col items-center gap-2 select-none">
                    <Activity className="animate-spin text-accent-coral" size={24} />
                    <span className="text-[10px] uppercase tracking-widest text-zinc-400 font-bold">Simulating...</span>
                  </div>
                </div>
              )}

              {error && (
                <div className="absolute inset-0 bg-black/40 backdrop-blur-xs flex items-center justify-center z-10 px-6">
                  {error.includes('coming soon') ? (
                    <div className="text-center max-w-xs space-y-2">
                      <HelpCircle className="text-zinc-500 mx-auto" size={24} />
                      <h4 className="text-xs font-bold text-zinc-300">Flavour Network Stub</h4>
                      <p className="text-[10px] text-zinc-500">Molecular compounds networks are coming soon in v2.</p>
                    </div>
                  ) : (
                    <div className="text-center max-w-xs space-y-2">
                      <AlertCircle className="text-red-400 mx-auto animate-pulse" size={24} />
                      <h4 className="text-xs font-bold text-zinc-300">Simulation Error</h4>
                      <p className="text-[10px] text-zinc-500">{error}</p>
                    </div>
                  )}
                </div>
              )}

              <canvas
                ref={canvasRef}
                width={500}
                height={320}
                onMouseDown={handleMouseDown}
                onMouseMove={handleMouseMove}
                onMouseUp={handleMouseUp}
                onMouseLeave={handleMouseUp}
                className="w-full h-full cursor-grab active:cursor-grabbing"
              />

              {/* Color legend overlay */}
              <div className="absolute bottom-3 left-3 bg-black/70 backdrop-blur-xs px-3 py-1.5 rounded-lg flex gap-3 text-[9px] font-bold tracking-wider select-none border border-zinc-900">
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-node-cocktail block" />
                  <span className="text-zinc-300 uppercase">Cocktail</span>
                </div>
                <div className="flex items-center gap-1">
                  <span className="w-2 h-2 rounded-full bg-node-ingredient block" />
                  <span className="text-zinc-300 uppercase">Ingredient</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right Block: Info Panels */}
          <div className="w-full lg:w-[260px] flex flex-col gap-4 shrink-0">
            {/* Stats Panel */}
            <div className="p-4 rounded-2xl bg-white/40 dark:bg-zinc-800/20 border border-white/50 dark:border-zinc-800/40">
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-ink-muted dark:text-zinc-400 mb-3 flex items-center gap-1 select-none">
                <Activity size={14} className="text-accent-coral" />
                Network Statistics
              </h3>
              <div className="grid grid-cols-3 gap-2 text-center select-none">
                <div className="bg-white/50 dark:bg-zinc-800/40 p-2 rounded-xl border border-white/40 dark:border-zinc-800/50">
                  <span className="text-sm font-extrabold text-node-cocktail">{stats.cocktails}</span>
                  <p className="text-[8px] text-zinc-500 uppercase tracking-wider mt-0.5">Cocktails</p>
                </div>
                <div className="bg-white/50 dark:bg-zinc-800/40 p-2 rounded-xl border border-white/40 dark:border-zinc-800/50">
                  <span className="text-sm font-extrabold text-node-ingredient">{stats.ingredients}</span>
                  <p className="text-[8px] text-zinc-500 uppercase tracking-wider mt-0.5">Ingredients</p>
                </div>
                <div className="bg-white/50 dark:bg-zinc-800/40 p-2 rounded-xl border border-white/40 dark:border-zinc-800/50">
                  <span className="text-sm font-extrabold text-node-compound">{stats.compounds}</span>
                  <p className="text-[8px] text-zinc-500 uppercase tracking-wider mt-0.5">Flavours</p>
                </div>
              </div>
            </div>

            {/* Inspector Panel */}
            <div className="p-4 rounded-2xl bg-white/40 dark:bg-zinc-800/20 border border-white/50 dark:border-zinc-800/40 flex-grow flex flex-col min-h-[160px]">
              <h3 className="text-xs font-extrabold uppercase tracking-widest text-ink-muted dark:text-zinc-400 mb-3 flex items-center gap-1 select-none">
                <Info size={14} className="text-accent-coral" />
                Relationship Inspector
              </h3>

              {selectedNode ? (
                <div className="flex flex-col gap-3 animate-fade-in flex-grow">
                  <div className="select-none">
                    <span className={`text-[8px] font-extrabold uppercase tracking-widest px-2 py-0.5 rounded-full inline-block mb-1
                      ${selectedNode.type === 'cocktail' ? 'bg-node-cocktail/10 text-node-cocktail' : 'bg-node-ingredient/10 text-node-ingredient'}
                    `}>
                      {selectedNode.type}
                    </span>
                    <h4 className="text-sm font-extrabold text-ink dark:text-zinc-200 leading-tight">
                      {selectedNode.name}
                    </h4>
                  </div>

                  <div className="border-t border-zinc-200/30 pt-2 flex flex-col flex-grow">
                    <span className="text-[9px] uppercase tracking-wider font-extrabold text-zinc-400 dark:text-zinc-500 mb-2 select-none">
                      Connected Nodes ({connections.length})
                    </span>
                    <div className="flex flex-col gap-1 overflow-y-auto max-h-[120px] no-scrollbar pr-1">
                      {connections.map((node) => (
                        <button
                          key={node.id}
                          onClick={() => selectNodeById(node.id)}
                          className="w-full text-left px-2 py-1.5 rounded-lg bg-white/30 hover:bg-white/60 dark:bg-zinc-800/20 dark:hover:bg-zinc-800/50 text-[10px] font-semibold text-ink-muted hover:text-ink dark:text-zinc-400 dark:hover:text-zinc-200 transition-all select-none truncate"
                        >
                          {node.name}
                        </button>
                      ))}
                      {connections.length === 0 && (
                        <span className="text-[9px] text-zinc-400 italic">No node connections resolved.</span>
                      )}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="flex flex-col items-center justify-center flex-grow text-center text-zinc-400 italic text-[10px] select-none py-6">
                  Click a node on the canvas to inspect its molecular details.
                </div>
              )}
            </div>

          </div>

        </div>
      </GlassCard>
    </section>
  );
}

export default CocktailNetworkPreview;
