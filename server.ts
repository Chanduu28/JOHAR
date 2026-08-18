import express from 'express';
import path from 'path';
import { createServer as createViteServer } from 'vite';
import { GoogleGenAI, Type } from '@google/genai';

async function startServer() {
  const app = express();
  const PORT = 3000;

  app.use(express.json({ limit: '20mb' }));

  // Initialize Gemini client lazily or safely
  const getAiClient = () => {
    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return null;
    }
    return new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });
  };

  // Health check
  app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', time: new Date().toISOString() });
  });

  // AI Travel Planner Endpoint
  app.post('/api/ai/planner', async (req, res) => {
    try {
      const ai = getAiClient();
      const {
        startLocation = 'Ranchi',
        targetRegion = 'Ranchi & Netarhat Circuit',
        days = 3,
        budget = 8000,
        groupType = 'Family',
        travelStyle = 'Balanced',
        interests = ['Waterfalls', 'Eco Escapes'],
        modificationPrompt = '',
        existingItinerary = null
      } = req.body;

      if (!ai) {
        // Fallback response if GEMINI_API_KEY is not set
        return res.json({
          source: 'mock',
          itinerary: {
            id: 'trip_' + Date.now(),
            title: `${days}-Day ${travelStyle} Jharkhand Journey`,
            startLocation,
            targetRegion,
            days: Number(days),
            budgetTotal: Number(budget),
            groupType,
            travelStyle,
            interests,
            daysList: [
              {
                dayNumber: 1,
                title: 'Arrival & Iconic Cascades of Ranchi',
                morningActivity: 'Arrive at Ranchi, check into hotel and visit Hundru Falls (98m drop).',
                afternoonActivity: 'Explore Jonha Falls and Sita Falls along Purulia Road.',
                eveningActivity: 'Sunset tea and local Dhuska with Ghugni at Morabadi food street.',
                suggestedStay: 'Hotel Chanakya BNR / Hotel Natraj Vihar',
                suggestedFood: 'Dhuska, Chilka Roti & Aloo Chokha',
                estimatedDayCost: Math.round(Number(budget) * 0.3),
                routeNotes: 'Well-paved road from Ranchi city center (approx. 45 km).',
                ecoTip: 'Keep plastics in bag; support local village tea stalls.'
              },
              {
                dayNumber: 2,
                title: 'Valley Curves & Patratu Dam Boating',
                morningActivity: 'Drive through scenic Patratu Valley hairpin bends.',
                afternoonActivity: 'Speedboating & lunch at JTDC Patratu Lake Resort.',
                eveningActivity: 'Visit Tagor Hill in evening for panoramic Ranchi skyline views.',
                suggestedStay: 'Patratu Lake Resort or Ranchi Stay',
                suggestedFood: 'Rugra Wild Mushroom curry & Madua Roti',
                estimatedDayCost: Math.round(Number(budget) * 0.35),
                routeNotes: 'Patratu Valley ghat section requires steady driving speed.',
                ecoTip: 'Wear lifejackets during boat ride; do not litter in lake.'
              },
              {
                dayNumber: 3,
                title: 'Sohrai Art Heritage & Local Craft Souvenirs',
                morningActivity: 'Visit Hazaribagh Sohrai & Khovar art village trail.',
                afternoonActivity: 'Interact with tribal women painters and shop authentic Dokra brass craft.',
                eveningActivity: 'Return journey with sweet Arsa Roti souvenirs.',
                suggestedStay: 'Homebound / Station transfer',
                suggestedFood: 'Rice Flour Pittha & Sattu drink',
                estimatedDayCost: Math.round(Number(budget) * 0.35),
                routeNotes: 'Hazaribagh is 90 km from Ranchi via NH-33 expressway.',
                ecoTip: 'Buy handicraft directly from village cooperatives.'
              }
            ],
            costBreakdown: {
              travel: Math.round(Number(budget) * 0.25),
              stay: Math.round(Number(budget) * 0.35),
              food: Math.round(Number(budget) * 0.20),
              tickets: Math.round(Number(budget) * 0.08),
              localTransport: Math.round(Number(budget) * 0.05),
              shopping: Math.round(Number(budget) * 0.04),
              emergencyBuffer: Math.round(Number(budget) * 0.03)
            },
            createdAt: new Date().toISOString()
          }
        });
      }

      const promptText = modificationPrompt
        ? `You are updating an existing Jharkhand travel itinerary.
           User instruction for change: "${modificationPrompt}"
           Current itinerary context: ${JSON.stringify(existingItinerary)}
           Target: ${days} days, budget ₹${budget}, group: ${groupType}, interests: ${interests.join(', ')}.`
        : `Generate a realistic, authentic day-by-day travel itinerary for Jharkhand, India.
           Start location: ${startLocation}
           Destination / Region focus: ${targetRegion}
           Duration: ${days} days
           Total Budget: ₹${budget}
           Group Type: ${groupType} (Solo/Couple/Family/Friends)
           Travel Style: ${travelStyle}
           Interests: ${interests.join(', ')}

           Include real Jharkhand destinations (e.g. Hundru, Netarhat, Betla, Patratu, Deoghar, Parasnath, Lodh Falls, Hazaribagh Sohrai art, Kiriburu), authentic local food (Dhuska, Rugra, Chilka Roti, Pittha), eco guidance, and realistic cost breakdowns.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: promptText,
        config: {
          systemInstruction: 'You are the Johar AI Travel Engineering Assistant for Jharkhand Tourism. Generate authentic, respectful, precise JSON itineraries with real places, accurate route notes, eco tips, and balanced budget breakdowns.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING },
              startLocation: { type: Type.STRING },
              targetRegion: { type: Type.STRING },
              days: { type: Type.INTEGER },
              budgetTotal: { type: Type.NUMBER },
              daysList: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    dayNumber: { type: Type.INTEGER },
                    title: { type: Type.STRING },
                    morningActivity: { type: Type.STRING },
                    afternoonActivity: { type: Type.STRING },
                    eveningActivity: { type: Type.STRING },
                    suggestedStay: { type: Type.STRING },
                    suggestedFood: { type: Type.STRING },
                    estimatedDayCost: { type: Type.NUMBER },
                    routeNotes: { type: Type.STRING },
                    ecoTip: { type: Type.STRING }
                  },
                  required: ['dayNumber', 'title', 'morningActivity', 'afternoonActivity', 'eveningActivity', 'suggestedStay', 'suggestedFood', 'estimatedDayCost', 'routeNotes']
                }
              },
              costBreakdown: {
                type: Type.OBJECT,
                properties: {
                  travel: { type: Type.NUMBER },
                  stay: { type: Type.NUMBER },
                  food: { type: Type.NUMBER },
                  tickets: { type: Type.NUMBER },
                  localTransport: { type: Type.NUMBER },
                  shopping: { type: Type.NUMBER },
                  emergencyBuffer: { type: Type.NUMBER }
                },
                required: ['travel', 'stay', 'food', 'tickets', 'localTransport', 'shopping', 'emergencyBuffer']
              }
            },
            required: ['title', 'startLocation', 'targetRegion', 'days', 'budgetTotal', 'daysList', 'costBreakdown']
          }
        }
      });

      const parsed = JSON.parse(response.text || '{}');
      return res.json({
        source: 'gemini',
        itinerary: {
          id: 'trip_' + Date.now(),
          groupType,
          travelStyle,
          interests,
          createdAt: new Date().toISOString(),
          ...parsed
        }
      });
    } catch (error: any) {
      console.error('Planner Error:', error);
      res.status(500).json({ error: 'Failed to generate itinerary', message: error.message });
    }
  });

  // Johar Assistant Endpoint
  app.post('/api/ai/assistant', async (req, res) => {
    try {
      const ai = getAiClient();
      const { query, userContext = {} } = req.body;

      if (!ai) {
        return res.json({
          reply: `Johar! I'm your Jharkhand Travel Assistant. For "${query}", I recommend checking out Hundru Falls, Patratu Valley, or Netarhat Hills! How can I help you plan your budget, stay, or local food journey?`
        });
      }

      const systemPrompt = `You are "Johar", a warm, empathetic, highly knowledgeable local travel companion for Jharkhand, India.
                             You promote Jharkhand's eco-tourism, waterfalls, forests, tribal heritage (Santhal, Munda, Oraon, Ho), spiritual shrines (Baidyanath Dham, Parasnath, Rajrappa), local delicacies (Dhuska, Rugra, Chilka Roti), and arts (Sohrai, Khovar, Dokra).
                             Context provided by user: ${JSON.stringify(userContext)}.
                             Provide concise, highly helpful, practical answers with clear tips, route advice, family safety notes, or cost estimates. Never fabricate exact official prices; use estimates when needed.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: query,
        config: {
          systemInstruction: systemPrompt,
          temperature: 0.7,
        }
      });

      res.json({ reply: response.text });
    } catch (error: any) {
      console.error('Assistant Error:', error);
      res.status(500).json({ error: 'Assistant failed', message: error.message });
    }
  });

  // Heritage Lens Endpoint
  app.post('/api/ai/lens', async (req, res) => {
    try {
      const ai = getAiClient();
      const { imageBase64, mimeType = 'image/jpeg' } = req.body;

      if (!ai || !imageBase64) {
        return res.json({
          identification: 'Sample Artwork / Landscape',
          confidence: 'Medium',
          category: 'Cultural Art / Destination',
          culturalContext: 'This resembles traditional Sohrai tribal wall painting or a Chotanagpur waterfall landscape.',
          historicalBackground: 'Jharkhand features ancient rock art at Isco caves and centuries-old tribal crafts.',
          nearbyDestinations: ['Hazaribagh Sohrai Trail', 'Hundru Falls', 'Netarhat Hills'],
          suggestedActions: ['Explore Sohrai Art Gallery', 'Plan a day trip to Hazaribagh', 'Check nearby homestays']
        });
      }

      const cleanBase64 = imageBase64.replace(/^data:image\/\w+;base64,/, '');

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: {
          parts: [
            {
              inlineData: {
                mimeType,
                data: cleanBase64
              }
            },
            {
              text: 'Analyze this photograph in the context of Jharkhand, India tourism, culture, art, craft, food, or natural landmark. Identify the object, monument, waterfall, art style (e.g., Sohrai, Khovar, Dokra, Chhau mask), temple, or dish. State confidence level clearly.'
            }
          ]
        },
        config: {
          systemInstruction: 'You are an expert cultural heritage scientist and Jharkhand tourism guide. Analyze uploaded images and provide structured JSON recognition results.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              identification: { type: Type.STRING },
              confidence: { type: Type.STRING, description: 'High, Medium, or Low' },
              category: { type: Type.STRING },
              culturalContext: { type: Type.STRING },
              historicalBackground: { type: Type.STRING },
              nearbyDestinations: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              suggestedActions: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ['identification', 'confidence', 'category', 'culturalContext', 'nearbyDestinations', 'suggestedActions']
          }
        }
      });

      const result = JSON.parse(response.text || '{}');
      res.json(result);
    } catch (error: any) {
      console.error('Heritage Lens Error:', error);
      res.status(500).json({ error: 'Heritage Lens failed', message: error.message });
    }
  });

  // Smart Search Endpoint
  app.post('/api/ai/search', async (req, res) => {
    try {
      const ai = getAiClient();
      const { query = '' } = req.body;

      if (!ai) {
        return res.json({
          parsedKeywords: [query],
          suggestedCategory: null,
          suggestedDistrict: null
        });
      }

      const response = await ai.models.generateContent({
        model: 'gemini-3.6-flash',
        contents: `Parse this user natural language travel query for Jharkhand tourism: "${query}".
                   Extract category (e.g. Waterfalls, Eco Escapes, Tribal Culture, Spiritual Journeys, Adventure, Food), target district in Jharkhand if mentioned (e.g. Ranchi, Latehar, Deoghar, Giridih, Ramgarh), budget limits if mentioned, and clean keywords.`,
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              parsedKeywords: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              },
              suggestedCategory: { type: Type.STRING },
              suggestedDistrict: { type: Type.STRING },
              maxBudget: { type: Type.NUMBER }
            },
            required: ['parsedKeywords']
          }
        }
      });

      res.json(JSON.parse(response.text || '{}'));
    } catch (error: any) {
      console.error('Smart Search Error:', error);
      res.status(500).json({ error: 'Search parsing failed', message: error.message });
    }
  });

  // Vite middleware in dev
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`JOHAR full-stack server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
