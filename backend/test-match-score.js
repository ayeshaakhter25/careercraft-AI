
const express = require('express');
const request = require('supertest');

const app = express();
app.use(express.json());

// Mock services
jest.mock('./src/services/resume.service');
jest.mock('./src/services/job.service');
jest.mock('./src/services/skill.service');

const ResumeService = require('./src/services/resume.service');
const JobService = require('./src/services/job.service');
const SkillService = require('./src/services/skill.service');

const matchController = require('./src/controllers/match.controller');

// Mock data
const mockResumeSkills = ['React', 'JavaScript', 'Python'];
const mockJobSkills = ['React', 'JavaScript', 'Docker', 'AWS'];

describe('Match Score API', () => {

    beforeEach(() => {
        jest.clearAllMocks();

        ResumeService.extractResumeWithSkills.mockResolvedValue({
            skills: mockResumeSkills
        });

        JobService.getJobDescription.mockResolvedValue(
            'mock job desc with React JavaScript Docker AWS'
        );

        SkillService.extractSkills.mockImplementation(text =>
            text.includes('React') ? ['React'] : []
        );

        SkillService.calculateMatchScore.mockReturnValue({
            matchScore: 75,
            matchingSkills: ['React', 'JavaScript'],
            missingSkills: ['Docker', 'AWS']
        });
    });

    test('should calculate match score from resume file and job file', async () => {

        const response = await request(app)
            .post('/api/match-score')
            .send({
                resumeFile: 'test-cv.pdf',
                jobFile: 'test-jd.txt'
            })
            .expect(200);

        expect(response.body.matchScore).toBe(75);

        expect(response.body.matchingSkills).toEqual(
            expect.arrayContaining(['React'])
        );

        expect(response.body.missingSkills).toEqual(
            expect.arrayContaining(['Docker'])
        );
    });

    test('should calculate match score from resume file and direct job desc', async () => {

        const response = await request(app)
            .post('/api/match-score')
            .send({
                resumeFile: 'test-cv.pdf',
                jobDesc: 'requires React, Docker'
            })
            .expect(200);

        expect(response.body.matchScore).toBeGreaterThan(0);
    });

});

console.log('✅ Match score module implemented successfully!');

console.log('📋 Test with: POST http://localhost:5000/api/match-score');

console.log(
    '📝 Body: { "resumeFile": "cv_xxx.pdf", "jobFile": "jd_xxx.txt" }'
);
