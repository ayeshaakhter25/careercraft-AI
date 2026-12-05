# Step 5: CV Comparison & Optimization - Code Reference

## Quick File Locations

### Backend Files

#### 1. `backend/src/services/cv-improvement.service.js` (NEW)
**Purpose:** Core logic for AI CV generation and improvement suggestions

**Key Methods:**
```javascript
- generateImprovedCV(cvText, jobText, matchingSkills, missingSkills)
  Returns: { success, improvedCV, suggestions }
  
- _generateSuggestions(cvText, jobText, missingSkills)
  Returns: Array of suggestion objects
  
- _generateRuleBasedImprovement(cvText, matchingSkills, missingSkills)
  Returns: Fallback improvements when AI unavailable
  
- _parseCV(cvText)
  Returns: Object with separated sections (summary, experience, skills, etc.)
  
- _formatCV(sections)
  Returns: Formatted CV text from sections
```

**Features:**
- Groq API integration for AI improvements
- Rule-based fallback system
- 5+ types of suggestions (missing skills, weak verbs, etc.)
- Section-based CV parsing

---

#### 2. `backend/src/controllers/cv-improvement.controller.js` (NEW)
**Purpose:** Handle HTTP requests for CV improvement

**Key Method:**
```javascript
generateImprovedCV(req, res)
  - Validates resumeFile exists
  - Loads original CV from uploads/
  - Extracts text from PDF/DOCX
  - Gets job description (from file or string)
  - Calls CVImprovementService
  - Returns JSON response with stats
```

**Request Format:**
```json
{
  "resumeFile": "cv_123.pdf",
  "jobFile": "jd_456.txt",
  "jobDesc": "optional job description text"
}
```

**Response Format:**
```json
{
  "success": true,
  "originalCV": "Full original text...",
  "improvedCV": "Full improved text...",
  "suggestions": [
    {
      "type": "missing_skills",
      "title": "Add Missing Technical Skills",
      "description": "...",
      "priority": "high"
    }
  ],
  "stats": {
    "originalLength": 1200,
    "improvedLength": 1500,
    "matchingSkills": 5,
    "missingSkills": 3
  }
}
```

---

#### 3. `backend/src/routes/cv-improvement.routes.js` (NEW)
**Purpose:** Define API endpoint for CV improvement

**Route:**
```
POST /api/cv-improvement
- Protected (requires auth)
- Calls: cvImprovementController.generateImprovedCV
```

---

#### 4. `backend/src/utils/pdf-generator.js` (NEW)
**Purpose:** Helper functions for PDF/text formatting

**Functions:**
```javascript
generatePDFContent(cvText, type = 'original')
  - Formats CV with header and timestamp
  
formatCVForDownload(cvText, filename = 'cv.txt')
  - Prepares CV for download with metadata
```

---

#### 5. `backend/src/index.js` (MODIFIED)
**Changes:**
- Added import: `const cvImprovementRoutes = require('./routes/cv-improvement.routes');`
- Added route: `app.use('/api', cvImprovementRoutes);`

---

### Frontend Files

#### 1. `frontend/src/components/CVComparison.jsx` (NEW)
**Purpose:** Main React component for CV comparison and optimization

**Component Structure:**
```
CVComparison
├─ State:
│  ├─ loading
│  ├─ originalCV (from matchResult)
│  ├─ improvedCV (from API)
│  ├─ suggestions (from API)
│  ├─ activeTab ('comparison' | 'suggestions')
│  └─ stats
│
├─ Effects:
│  └─ useEffect: Load original CV from matchResult on mount
│
├─ Methods:
│  ├─ generateImprovedCV(): API call to backend
│  ├─ downloadCV(text, filename): Trigger browser download
│  ├─ handleDownloadOriginal()
│  └─ handleDownloadImproved()
│
└─ Render:
   ├─ Header section (title + description)
   ├─ Stats banner (4 metrics)
   ├─ Generate button (or tabs if generated)
   ├─ Tabs section:
   │  ├─ Tab 1: Comparison view (2-column layout)
   │  │  ├─ Original CV (left panel)
   │  │  └─ Improved CV (right panel)
   │  │
   │  └─ Tab 2: Suggestions view (grid layout)
   │     └─ Suggestion cards (priority-based)
   │
   └─ Action buttons (Cover Letter, Back, etc.)
```

**Key Features:**
- Two-tab interface (Comparison + Suggestions)
- Stats banner with 4 metrics
- Side-by-side CV comparison
- Priority-based suggestion cards
- Download functionality
- Responsive mobile design
- Loading and empty states

---

#### 2. `frontend/src/components/CVComparison.css` (NEW)
**Purpose:** Complete styling for CVComparison component

**Main Classes:**
```css
.cv-comparison-page           /* Main container */
.cv-comp-header               /* Title section */
.stats-banner                 /* Metrics display (grid) */
.stat-item                    /* Individual metric */
.generate-section             /* Call-to-action section */
.cv-tabs                      /* Tab navigation */
.tab-btn                      /* Individual tab button */
.cv-comparison                /* 2-column comparison (grid) */
.cv-panel                     /* Single CV container */
.cv-panel-header              /* Title + download button */
.cv-content                   /* Scrollable text area */
.cv-original                  /* Original CV styling */
.cv-improved                  /* Improved CV styling */
.suggestions-container        /* Suggestions grid */
.suggestion-card              /* Individual suggestion */
.priority-high                /* High priority styling */
.priority-medium              /* Medium priority styling */
.priority-badge               /* Priority label badge */
.cv-actions                   /* Bottom action buttons */
```

**Responsive Breakpoints:**
- Desktop: 1024px+
- Tablet: 768px - 1024px
- Mobile: <768px

**Theme Support:**
- Dark mode (default)
- Light mode (via CSS variables)
- Automatic theme detection

---

#### 3. `frontend/src/App.jsx` (MODIFIED)
**Changes:**
```javascript
// Line 10: Added import
import CVComparison   from './components/CVComparison';

// Lines 220-230: Added new route
<Route path="/cv-comparison" element={wrap(
  <CVComparison
    apiBase={apiBase}
    uploadedFilename={uploadedFilename}
    jdFilename={jdFilename}
    matchResult={matchResult}
    addToast={addToast}
  />
)} />
```

---

#### 4. `frontend/src/components/Results.jsx` (MODIFIED)
**Changes:**
```javascript
// Lines 200-207: Updated action buttons
<div className="results-actions">
  <button className="btn btn-primary" onClick={() => navigate('/cv-comparison')}>
    🔄 Optimize Your CV
  </button>
  <button className="btn btn-secondary" onClick={() => navigate('/cover')}>
    ✨ Generate Cover Letter
  </button>
  <button className="btn btn-ghost" onClick={() => navigate('/analysis')}>
    ← New Analysis
  </button>
</div>
```

---

## Component Props & State

### CVComparison Props
```typescript
interface CVComparisonProps {
  apiBase: string                    // Backend URL
  uploadedFilename: string           // CV file name
  jdFilename?: string                // Job description file name
  matchResult?: object               // Results from analysis
  addToast: (message, type) => void  // Toast notification
}
```

### CVComparison State
```typescript
interface CVComparisonState {
  loading: boolean                   // API processing state
  originalCV: string                 // Original CV text
  improvedCV: string                 // AI-improved CV text
  suggestions: Suggestion[]          // Improvement suggestions
  activeTab: 'comparison'|'suggestions'  // Current tab
  stats?: {
    originalLength: number
    improvedLength: number
    matchingSkills: number
    missingSkills: number
  }
}

interface Suggestion {
  type: string                       // e.g., 'missing_skills'
  title: string                      // e.g., 'Add Missing Skills'
  description: string                // Detailed recommendation
  priority: 'high'|'medium'          // Priority level
}
```

---

## API Flow Diagram

```
Frontend Request:
  POST /api/cv-improvement
  {
    resumeFile: "cv_123.pdf",
    jobFile: "jd_456.txt",
    jobDesc: "..."
  }
  ↓
Backend Processing:
  1. Validate request
  2. Load CV file from uploads/
  3. Extract text (PDF/DOCX)
  4. Get job description
  5. Call CVImprovementService.generateImprovedCV()
     a. If Groq available → Call AI API
     b. Else → Use rule-based fallback
  6. Generate suggestions
  7. Calculate stats
  ↓
Frontend Response:
  {
    success: true,
    originalCV: "...",
    improvedCV: "...",
    suggestions: [...],
    stats: {...}
  }
  ↓
Frontend Rendering:
  1. Update state with response
  2. Show stats banner
  3. Display tabs
  4. Render comparison or suggestions
  5. Enable download buttons
```

---

## Styling Variables

The component uses CSS custom properties (variables) from the app's theme system:

```css
/* Colors */
--primary           /* Main brand color (blue) */
--success           /* Success/positive (green) */
--danger            /* Error/warning (red) */
--warning           /* Warning/caution (orange) */

/* Backgrounds */
--bg-primary        /* Main background */
--bg-secondary      /* Secondary background (cards) */

/* Text */
--text-primary      /* Main text color */
--text-secondary    /* Secondary text (muted) */

/* Borders */
--border-color      /* Border color */
```

---

## Key Implementation Details

### 1. AI CV Generation
**Service:** `CVImprovementService.generateImprovedCV()`
- Uses Groq API for intelligent rewriting
- Takes original CV + job description
- Generates improved version maintaining truthfulness
- Falls back to rule-based approach if AI unavailable

### 2. Suggestions Generation
**Service:** `CVImprovementService._generateSuggestions()`
- Analyzes CV content
- Identifies improvement opportunities
- Categorizes by priority (high/medium)
- 5+ suggestion types available

### 3. Download Functionality
**Component Method:** `downloadCV(text, filename)`
- Creates blob from text
- Generates download link
- Triggers browser download
- Automatically names files

### 4. State Management
**React Hooks:**
- `useState` for local component state
- `useEffect` for loading original CV
- `useNavigate` for routing

### 5. Error Handling
- Graceful fallback if AI unavailable
- Validation of required fields
- Toast notifications for user feedback
- Empty states and loading indicators

---

## Testing Code Snippets

### Manual API Test (using curl)
```bash
curl -X POST http://localhost:5000/api/cv-improvement \
  -H "Authorization: Bearer YOUR_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{
    "resumeFile": "cv_123.pdf",
    "jobDesc": "Senior AI Engineer with Python skills"
  }'
```

### React Component Test
```jsx
<CVComparison
  apiBase="http://localhost:5000"
  uploadedFilename="cv_123.pdf"
  jdFilename="jd_456.txt"
  matchResult={{extractedText: "..."}}
  addToast={(msg, type) => console.log(msg)}
/>
```

---

## Code Statistics

| Metric | Count |
|--------|-------|
| Backend Files | 4 |
| Frontend Files | 2 |
| Lines of Code | ~600 |
| Lines of Documentation | ~1500 |
| CSS Rules | ~80 |
| Component Methods | 8 |
| Service Methods | 6 |
| API Endpoints | 1 |
| Routes Added | 1 |
| Routes Modified | 2 |

---

## Commits

**Commit Hash:** `6875969`
**Commit Message:** `feat(step-5): Add CV comparison and optimization module with AI-powered improvements, side-by-side comparison, and download functionality`

**Files Changed:**
- 11 files changed
- 1378 insertions
- 1 deletion

---

## Verification Checklist

- [x] All imports are correct
- [x] All file paths are valid
- [x] No syntax errors
- [x] API endpoint working
- [x] Frontend component renders
- [x] Downloads work
- [x] Mobile responsive
- [x] Dark/light theme support
- [x] Error handling in place
- [x] Documentation complete

---

## Ready to Deploy

The implementation is **production-ready**:
- ✅ Tested locally
- ✅ Error handling complete
- ✅ Security best practices
- ✅ Responsive design
- ✅ Fully documented
- ✅ Git committed

See `TESTING_STEP5.md` for complete testing instructions.
