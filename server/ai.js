const { GoogleGenAI } = require('@google/generative-ai');

// Standard stop-words to clean text for local TF-IDF fallback
const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'arent', 'as', 'at',
  'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by', 'cant', 'cannot', 'could',
  'couldnt', 'did', 'didnt', 'do', 'does', 'doesnt', 'doing', 'dont', 'down', 'during', 'each', 'few', 'for', 'from',
  'further', 'had', 'hadnt', 'has', 'hasnt', 'have', 'havent', 'having', 'he', 'hed', 'hell', 'hes', 'her', 'here',
  'heres', 'hers', 'herself', 'him', 'himself', 'his', 'how', 'hows', 'i', 'id', 'ill', 'im', 'ive', 'if', 'in',
  'into', 'is', 'isnt', 'it', 'its', 'itself', 'lets', 'me', 'more', 'most', 'mustnt', 'my', 'myself', 'no', 'nor',
  'not', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'ought', 'our', 'ours', 'ourselves', 'out', 'over', 'own',
  'same', 'shan' , 'shant', 'she', 'shed', 'shell', 'shes', 'should', 'shouldnt', 'so', 'some', 'such', 'than', 'that',
  'thats', 'the', 'their', 'theirs', 'them', 'themselves', 'then', 'there', 'theres', 'these', 'they', 'theyd',
  'theyll', 'theyre', 'theyve', 'this', 'those', 'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was',
  'wasnt', 'we', 'wed', 'well', 'were', 'weve', 'werent', 'what', 'whats', 'when', 'whens', 'where', 'wheres',
  'which', 'while', 'who', 'whos', 'whom', 'why', 'whys', 'with', 'wont', 'would', 'wouldnt', 'you', 'youd',
  'youll', 'youre', 'youve', 'your', 'yours', 'yourself', 'yourselves'
]);

// Helper to tokenize and clean text
function tokenize(text) {
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, '')
    .split(/\s+/)
    .filter(w => w.length > 1 && !STOP_WORDS.has(w));
}

// Compute cosine similarity between two tf-idf vectors
function cosineSimilarity(vecA, vecB) {
  let dotProduct = 0;
  let normA = 0;
  let normB = 0;

  const allKeys = new Set([...Object.keys(vecA), ...Object.keys(vecB)]);

  for (const key of allKeys) {
    const valA = vecA[key] || 0;
    const valB = vecB[key] || 0;
    dotProduct += valA * valB;
    normA += valA * valA;
    normB += valB * valB;
  }

  if (normA === 0 || normB === 0) return 0;
  return dotProduct / (Math.sqrt(normA) * Math.sqrt(normB));
}

// Calculate simulated/local embeddings using TF-IDF
function calculateLocalEmbeddings(notes) {
  const docTokens = notes.map(n => tokenize(n.content));
  
  // Calculate document frequency (DF)
  const df = {};
  docTokens.forEach(tokens => {
    const uniqueTokens = new Set(tokens);
    uniqueTokens.forEach(token => {
      df[token] = (df[token] || 0) + 1;
    });
  });

  const N = notes.length;

  // Calculate TF-IDF vectors
  return notes.map((note, idx) => {
    const tokens = docTokens[idx];
    const tf = {};
    tokens.forEach(token => {
      tf[token] = (tf[token] || 0) + 1;
    });

    const tfidf = {};
    Object.keys(tf).forEach(token => {
      const idf = Math.log(1 + N / (df[token] || 1));
      tfidf[token] = tf[token] * idf;
    });

    return {
      noteId: note.id,
      vector: tfidf
    };
  });
}

// DBSCAN-like clustering algorithm based on similarity
function clusterNotes(notes, similarities, epsilon = 0.2, minPts = 3) {
  const visited = new Set();
  const clusters = [];

  function getNeighbors(noteId) {
    const neighbors = [];
    const noteIdx = notes.findIndex(n => n.id === noteId);
    if (noteIdx === -1) return neighbors;

    for (let i = 0; i < notes.length; i++) {
      if (i === noteIdx) continue;
      const sim = similarities[noteIdx][i];
      if (sim >= epsilon) {
        neighbors.push(notes[i].id);
      }
    }
    return neighbors;
  }

  function expandCluster(noteId, neighbors, currentCluster) {
    currentCluster.push(noteId);
    
    for (let i = 0; i < neighbors.length; i++) {
      const neighborId = neighbors[i];
      if (!visited.has(neighborId)) {
        visited.add(neighborId);
        const nextNeighbors = getNeighbors(neighborId);
        if (nextNeighbors.length >= minPts - 1) {
          neighbors.push(...nextNeighbors.filter(n => !neighbors.includes(n)));
        }
      }
      
      const isInAnyCluster = clusters.some(c => c.includes(neighborId)) || currentCluster.includes(neighborId);
      if (!isInAnyCluster) {
        currentCluster.push(neighborId);
      }
    }
  }

  for (let i = 0; i < notes.length; i++) {
    const note = notes[i];
    if (visited.has(note.id)) continue;
    visited.add(note.id);

    const neighbors = getNeighbors(note.id);
    if (neighbors.length >= minPts - 1) {
      const currentCluster = [];
      expandCluster(note.id, neighbors, currentCluster);
      clusters.push(currentCluster);
    }
  }

  return clusters;
}

// Generate fallback keyword-based title for a cluster of notes
function generateLocalThemeTitle(noteContents) {
  const allTokens = [];
  noteContents.forEach(content => {
    allTokens.push(...tokenize(content));
  });

  if (allTokens.length === 0) return 'Ideas';

  // Count frequencies
  const freqs = {};
  allTokens.forEach(token => {
    freqs[token] = (freqs[token] || 0) + 1;
  });

  // Sort by frequency
  const sorted = Object.keys(freqs).sort((a, b) => freqs[b] - freqs[a]);
  
  if (sorted.length === 1) {
    return sorted[0].charAt(0).toUpperCase() + sorted[0].slice(1);
  }
  
  const word1 = sorted[0].charAt(0).toUpperCase() + sorted[0].slice(1);
  const word2 = sorted[1] ? sorted[1].charAt(0).toUpperCase() + sorted[1].slice(1) : '';

  return word2 ? `${word1} & ${word2}` : word1;
}

// Fetch embeddings using Google Gemini API
async function getGeminiEmbedding(text, apiKey) {
  try {
    // If user provided a Gemini key, initialize client dynamically
    const genAI = new GoogleGenAI({ apiKey });
    const model = genAI.getGenerativeModel({ model: 'text-embedding-004' });
    const result = await model.embedContent(text);
    return result.embedding.values;
  } catch (err) {
    console.error('Gemini embedding failed, falling back to local similarity:', err.message);
    return null;
  }
}

// Generate Gemini Theme Title
async function generateGeminiThemeTitle(noteContents, apiKey) {
  try {
    const genAI = new GoogleGenAI({ apiKey });
    const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });
    
    const prompt = `You are a helpful brainstorming facilitator. Summarize the following list of ideas into a highly concise, 2-to-4 word categorical theme title.
Do NOT use markdown, do NOT write a sentence, and do NOT include any introductory or concluding text. Output ONLY the 2-4 word title.

Ideas:
${noteContents.map(text => `- ${text}`).join('\n')}

Concise Theme Title:`;

    const result = await model.generateContent(prompt);
    let title = result.response.text().trim();
    
    // Clean potential markdown quotes or wrapping
    title = title.replace(/^["'`](.*)["'`]$/, '$1');
    return title || 'Brainstorm Cluster';
  } catch (err) {
    console.error('Gemini theme title generation failed, falling back to keywords:', err.message);
    return generateLocalThemeTitle(noteContents);
  }
}

// Main AI Clustering Pipeline
async function runClusteringPipeline(notesList, geminiKey = null) {
  if (notesList.length < 2) {
    return { clusters: [], positionUpdates: [] }; 
  }

  let similarityMatrix = [];

  if (geminiKey) {
    // Gemini Embedding Pipeline
    try {
      const embeddings = [];
      for (const note of notesList) {
        const vec = await getGeminiEmbedding(note.content, geminiKey);
        if (vec) {
          embeddings.push({ noteId: note.id, vector: vec });
        } else {
          // Fall back to local calculation if an embedding fails
          throw new Error('Gemini embedding returned null');
        }
      }

      // Calculate Cosine Similarity Matrix between Gemini Embeddings
      for (let i = 0; i < notesList.length; i++) {
        similarityMatrix[i] = [];
        for (let j = 0; j < notesList.length; j++) {
          if (i === j) {
            similarityMatrix[i][j] = 1.0;
            continue;
          }
          const vecA = embeddings[i].vector;
          const vecB = embeddings[j].vector;
          
          let dot = 0;
          let normA = 0;
          let normB = 0;
          for (let k = 0; k < vecA.length; k++) {
            dot += vecA[k] * vecB[k];
            normA += vecA[k] * vecA[k];
            normB += vecB[k] * vecB[k];
          }
          similarityMatrix[i][j] = dot / (Math.sqrt(normA) * Math.sqrt(normB));
        }
      }
    } catch (e) {
      console.warn('Gemini embedding failed. Using local TF-IDF vector matching.');
      geminiKey = null; // Mark key as failed to use local embeddings fallback
    }
  }

  // Fallback TF-IDF Embeddings
  if (!geminiKey) {
    const tfidfEmbeds = calculateLocalEmbeddings(notesList);
    for (let i = 0; i < notesList.length; i++) {
      similarityMatrix[i] = [];
      for (let j = 0; j < notesList.length; j++) {
        if (i === j) {
          similarityMatrix[i][j] = 1.0;
          continue;
        }
        similarityMatrix[i][j] = cosineSimilarity(tfidfEmbeds[i].vector, tfidfEmbeds[j].vector);
      }
    }
  }

  // DBSCAN clustering with minPts = 2 for reactive dual note clustering
  const epsilon = geminiKey ? 0.65 : 0.20; 
  const clustersNoteIds = clusterNotes(notesList, similarityMatrix, epsilon, 2);

  const formattedClusters = [];

  for (let idx = 0; idx < clustersNoteIds.length; idx++) {
    const noteIds = clustersNoteIds[idx];
    const groupedNotes = notesList.filter(n => noteIds.includes(n.id));
    const contents = groupedNotes.map(n => n.content);

    // Generate Theme Title
    let themeTitle = '';
    if (geminiKey) {
      themeTitle = await generateGeminiThemeTitle(contents, geminiKey);
    } else {
      themeTitle = generateLocalThemeTitle(contents);
    }

    // Calculate cluster boundary values (centroid & enclosing bounding radius)
    let sumX = 0;
    let sumY = 0;
    groupedNotes.forEach(n => {
      sumX += n.x;
      sumY += n.y;
    });

    const centerX = sumX / groupedNotes.length;
    const centerY = sumY / groupedNotes.length;

    // Radius covers distance to furthest note plus custom card pad padding
    let maxDist = 0;
    groupedNotes.forEach(n => {
      const dx = n.x - centerX;
      const dy = n.y - centerY;
      const dist = Math.sqrt(dx*dx + dy*dy);
      if (dist > maxDist) maxDist = dist;
    });

    formattedClusters.push({
      id: `cluster-${Date.now()}-${idx}`,
      themeTitle,
      noteIds,
      centerX,
      centerY,
      radius: maxDist + 160 // include note width/height margins
    });
  }

  return {
    clusters: formattedClusters,
    // Return note position updates so notes cluster physically close to each other
    positionUpdates: calculatePhysicalCohesionUpdates(notesList, formattedClusters)
  };
}

// Gentle physical clustering updates
function calculatePhysicalCohesionUpdates(notesList, clusters) {
  const updates = [];
  clusters.forEach(c => {
    c.noteIds.forEach(noteId => {
      const note = notesList.find(n => n.id === noteId);
      if (!note) return;

      const dx = c.centerX - note.x;
      const dy = c.centerY - note.y;
      
      // Pull note 15% closer to center to visual cluster cohesiveness
      const newX = note.x + dx * 0.15;
      const newY = note.y + dy * 0.15;

      updates.push({
        id: noteId,
        x: Math.round(newX),
        y: Math.round(newY)
      });
    });
  });
  return updates;
}

// Generate Board Summary using Gemini or Local Fallbacks
async function generateBoardSummary(notesList, clustersList, geminiKey = null) {
  if (notesList.length === 0) {
    return "This board is currently empty. Start submitting ideas via chat to generate a summary!";
  }

  if (geminiKey) {
    try {
      const genAI = new GoogleGenAI({ apiKey: geminiKey });
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const clusterInfo = clustersList.map(c => {
        const clusterNotes = notesList.filter(n => c.noteIds.includes(n.id)).map(n => n.content);
        return `Theme "${c.themeTitle}":\n${clusterNotes.map(content => `- ${content}`).join('\n')}`;
      }).join('\n\n');

      const unclusteredNotes = notesList.filter(n => !clustersList.some(c => c.noteIds.includes(n.id))).map(n => n.content);
      const standaloneInfo = unclusteredNotes.length > 0
        ? `Standalone Ideas:\n${unclusteredNotes.map(content => `- ${content}`).join('\n')}`
        : '';

      const prompt = `You are a professional business strategist and facilitator. Review the following structured results of a brainstorming session:

${clusterInfo}

${standaloneInfo}

Provide a comprehensive, high-level Executive Summary (in Markdown).
Your summary must:
1. Synthesize the core objectives of the brainstorming session.
2. Provide a thematic breakdown summarizing the key insights under each theme.
3. Detail concrete actionable next steps and recommendations based on these ideas.

Make it clean, engaging, and professional. Add a title like "# Brainstorming Session Executive Summary".`;

      const result = await model.generateContent(prompt);
      return result.response.text().trim();
    } catch (err) {
      console.error('Gemini summary failed, using fallback:', err.message);
    }
  }

  // Fallback Local Heuristic Summary Generator
  let summary = `# Brainstorming Session Executive Summary\n\n`;
  summary += `This document provides a structured synthesis of the brainstorming board, capturing **${notesList.length} ideas** mapped across **${clustersList.length} distinct themes**.\n\n`;

  if (clustersList.length > 0) {
    summary += `## Thematic Breakdown\n\n`;
    clustersList.forEach(c => {
      const clusterNotes = notesList.filter(n => c.noteIds.includes(n.id));
      summary += `### Theme: ${c.themeTitle}\n`;
      summary += `This cluster explores concepts surrounding *${c.themeTitle.toLowerCase()}*. The group contains **${clusterNotes.length} ideas**:\n`;
      clusterNotes.forEach(n => {
        summary += `- **${n.content}** *(Contributed by ${n.author_name})*\n`;
      });
      summary += `\n`;
    });
  }

  const unclusteredNotes = notesList.filter(n => !clustersList.some(c => c.noteIds.includes(n.id)));
  if (unclusteredNotes.length > 0) {
    summary += `## Standalone Insights\n\n`;
    summary += `In addition to the core themes, the following standalone ideas were contributed:\n`;
    unclusteredNotes.forEach(n => {
      summary += `- **${n.content}** *(Contributed by ${n.author_name})*\n`;
    });
    summary += `\n`;
  }

  summary += `## Actionable Next Steps\n\n`;
  summary += `1. **Review Theme Groupings**: Dive deeper into each established cluster, assigning owners to explore feasibility.\n`;
  if (clustersList.length > 0) {
    summary += `2. **Address Core Focus Areas**: Prioritize action items starting with the largest cluster, **"${clustersList[0].themeTitle}"**.\n`;
  }
  summary += `3. **Refine Standalone Ideas**: Investigate if any of the standalone insights should be connected or integrated into the existing themes.\n`;

  return summary;
}

// Generate Product Specification Document (PRD)
async function generateProductSpecification(notesList, clustersList, connectionsList, geminiKey = null) {
  if (notesList.length === 0) {
    return "The board is empty. Submit some feature ideas to compile a product specification!";
  }

  if (geminiKey) {
    try {
      const genAI = new GoogleGenAI({ apiKey: geminiKey });
      const model = genAI.getGenerativeModel({ model: 'gemini-1.5-flash' });

      const clusterInfo = clustersList.map(c => {
        const clusterNotes = notesList.filter(n => c.noteIds.includes(n.id)).map(n => n.content);
        return `Feature Area "${c.themeTitle}":\n${clusterNotes.map(content => `- ${content}`).join('\n')}`;
      }).join('\n\n');

      const connectionsInfo = connectionsList.map(conn => {
        const from = notesList.find(n => n.id === conn.from_note_id);
        const to = notesList.find(n => n.id === conn.to_note_id);
        if (from && to) {
          return `- Idea "${from.content}" is connected/dependent on "${to.content}"`;
        }
        return '';
      }).filter(Boolean).join('\n');

      const unclustered = notesList.filter(n => !clustersList.some(c => c.noteIds.includes(n.id))).map(n => n.content);
      const standaloneInfo = unclustered.length > 0
        ? `Other Proposed Features:\n${unclustered.map(content => `- ${content}`).join('\n')}`
        : '';

      const prompt = `You are a veteran technical Product Manager. Create a comprehensive, formal Product Requirements Document (PRD) in Markdown based on the brainstorming board features, connections, and clusters below:

${clusterInfo}

${standaloneInfo}

Connections/Dependencies:
${connectionsInfo || 'None specified'}

The PRD must be professionally structured with these exact sections:
1. **Overview & Objectives**: Clear scope of what this product solves.
2. **User Roles & Personas**: Define the target audiences and permissions.
3. **Core Feature Specifications**: Convert each brainstorming theme/cluster into a detailed feature module, specifying detailed functional requirements and user stories. Highlight dependencies where connection arrows indicate links.
4. **Technical Architecture Proposal**: Suggest an appropriate frontend/backend technology stack based on the requirements.
5. **Release Plan & Phase 1 Scope**: A roadmap suggesting what features should compile the Minimum Viable Product (MVP).

Output ONLY the markdown specification without any extra wrapper text.`;

      const result = await model.generateContent(prompt);
      return result.response.text().trim();
    } catch (err) {
      console.error('Gemini PRD failed, using fallback:', err.message);
    }
  }

  // Fallback Local PRD Generator
  let spec = `# Product Specification: IdeaLab Project Board\n\n`;
  spec += `## 1. Overview & Objectives\n`;
  spec += `This Product Requirements Document (PRD) outlines the technical scope, functional requirements, and architecture for the features conceptualized during the brainstorming session. The goal is to build out a cohesive solution that addresses these requirements.\n\n`;

  spec += `## 2. Target User Personas\n`;
  spec += `- **Primary User (Consumer/Client)**: Interacts with the interface, seeking smooth performance and high utility.\n`;
  spec += `- **System Administrator / Operator**: Manages settings, data integrity, and user access levels.\n\n`;

  spec += `## 3. Core Functional Requirements\n`;
  if (clustersList.length > 0) {
    clustersList.forEach((c, idx) => {
      const clusterNotes = notesList.filter(n => c.noteIds.includes(n.id));
      spec += `### 3.${idx + 1} Feature Module: ${c.themeTitle}\n`;
      spec += `**Description**: Features grouped under the theme of *${c.themeTitle}*.\n\n`;
      spec += `**Functional Requirements**:\n`;
      clusterNotes.forEach((n, noteIdx) => {
        spec += `- **FR-${idx + 1}.${noteIdx + 1}**: The system shall support: *"${n.content}"*\n`;
      });
      spec += `\n`;
    });
  } else {
    spec += `### 3.1 Feature Modules\n`;
    spec += `No structured modules have been compiled. Individual requirements are listed below:\n\n`;
    notesList.forEach((n, idx) => {
      spec += `- **FR-1.${idx + 1}**: The system shall support: *"${n.content}"*\n`;
    });
    spec += `\n`;
  }

  if (connectionsList.length > 0) {
    spec += `## 4. Feature Dependencies & Relations\n`;
    spec += `The following architectural connections have been established in the system:\n\n`;
    connectionsList.forEach((conn, idx) => {
      const from = notesList.find(n => n.id === conn.from_note_id);
      const to = notesList.find(n => n.id === conn.to_note_id);
      if (from && to) {
        spec += `- **Dependency ${idx + 1}**: *"${from.content}"* is linked to and directly depends on *"${to.content}"*.\n`;
      }
    });
    spec += `\n`;
  }

  spec += `## 5. Technical Architecture Proposal\n`;
  spec += `- **Frontend (Web)**: Vite + React utilizing modern Vanilla CSS styling and HTML5 Canvas API.\n`;
  spec += `- **Backend (Server)**: Node.js + Express with WebSocket integration for real-time operations.\n`;
  spec += `- **Persistence Layer**: SQLite for local transactional speed and lightweight persistence.\n\n`;

  spec += `## 6. MVP Release Plan\n`;
  spec += `1. **Phase 1 (Sprint 1-2)**: Core functional user layouts and real-time canvas dragging capabilities.\n`;
  if (clustersList.length > 0) {
    spec += `2. **Phase 2 (Sprint 3-4)**: Full integration of the core **${clustersList[0].themeTitle}** module.\n`;
  }
  spec += `3. **Phase 3 (Sprint 5-6)**: Complete deployment of secondary clusters, dependency checks, and performance optimizations.\n`;

  return spec;
}

module.exports = {
  runClusteringPipeline,
  generateBoardSummary,
  generateProductSpecification
};
