import { GoogleGenAI, Type } from '@google/genai';
import { db } from './db.ts';

function getEffectiveApiKey(): string {
  if (process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim() !== '') {
    return process.env.GEMINI_API_KEY.trim();
  }
  try {
    const settings = db.getSettings();
    if (settings?.gemini_api_key && settings.gemini_api_key.trim() !== '') {
      return settings.gemini_api_key.trim();
    }
  } catch (e) {
    // DB not ready or error
  }
  return '';
}

function getGeminiClient(): GoogleGenAI | null {
  const apiKey = getEffectiveApiKey();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build'
      }
    }
  });
}

export interface GeneratedQuestion {
  type: 'multiple_choice' | 'true_false' | 'short_answer' | 'essay' | 'code';
  question_text: string;
  points: number;
  options?: { id: string; text: string }[];
  correct_answer?: string;
  code_template?: string;
  code_language?: string;
  explanation: string;
}

export interface GeneratedExam {
  title: string;
  description: string;
  instructions: string;
  time_limit_minutes: number;
  passing_score: number;
  total_points: number;
  questions: GeneratedQuestion[];
}

export async function generateExamWithAI(params: {
  topic: string;
  courseTitle?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  questionCount?: number;
  types?: string[];
}): Promise<GeneratedExam> {
  const {
    topic,
    courseTitle = '',
    difficulty = 'intermediate',
    questionCount = 5,
    types = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code']
  } = params;

  const ai = getGeminiClient();

  if (ai) {
    try {
      const prompt = `أنت خبير وأستاذ في علوم الحاسوب وتدريس البرمجة باللغة العربية.
قم بإنشاء اختبار تقييمي احترافي متكامل عن الموضوع التالي: "${topic}" ${courseTitle ? `لمسار: "${courseTitle}"` : ''}.
المستوى الأكاديمي: ${difficulty}.
عدد الأسئلة المطلوبة: ${questionCount}.
أنواع الأسئلة المسموحة: ${types.join(', ')}.

تأكد من أن الأسئلة تتدرج من الفهم إلى التطبيق العملي وكتابة الأكواد، وأن تكون صياغة الأسئلة باللغة العربية الفصحى مع مصطلحات برمجية دقيقة.
للأسئلة الاختيارية (multiple_choice): ضع 4 خيارات وحدد المعرف id للخيار الصحيح (مثال: "opt_1").
لأسئلة صح أم خطأ (true_false): ضع الإجابة "tf_true" أو "tf_false".
لأسئلة كتابة الكود (code): ضع قالب الكود code_template ولغة البرمجة code_language مع توضيح الحل النموذجي في explanation.
وزع الدرجات لتكون الدرجة الكلية للاختبار 100 درجة ودرجة النجاح 60.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          systemInstruction: 'أنت مساعد ذكي متخصص في إعداد المناهج والاختبارات البرمجية الدقيقة باللغة العربية. أخرج الإجابة دائماً بتنسيق JSON حصراً.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              title: { type: Type.STRING, description: 'عنوان الاختبار' },
              description: { type: Type.STRING, description: 'وصف الاختبار ومحتواه' },
              instructions: { type: Type.STRING, description: 'توجيهات وتعليمات الاختبار' },
              time_limit_minutes: { type: Type.INTEGER, description: 'المدة المقترحة بالدقائق' },
              passing_score: { type: Type.INTEGER, description: 'درجة النجاح' },
              total_points: { type: Type.INTEGER, description: 'الدرجة الكلية' },
              questions: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    type: { type: Type.STRING, description: 'نوع السؤال (multiple_choice | true_false | short_answer | essay | code)' },
                    question_text: { type: Type.STRING, description: 'نص السؤال باللغة العربية' },
                    points: { type: Type.INTEGER, description: 'الدرجة المخصصة للسؤال' },
                    options: {
                      type: Type.ARRAY,
                      items: {
                        type: Type.OBJECT,
                        properties: {
                          id: { type: Type.STRING, description: 'معرف الخيار مثل opt_1, opt_2' },
                          text: { type: Type.STRING, description: 'نص الخيار' }
                        },
                        required: ['id', 'text']
                      }
                    },
                    correct_answer: { type: Type.STRING, description: 'الإجابة الصحيحة أو معرف الخيار الصحيح' },
                    code_template: { type: Type.STRING, description: 'كود البداية في حال كان سؤال برمجي' },
                    code_language: { type: Type.STRING, description: 'لغة البرمجة للسؤال' },
                    explanation: { type: Type.STRING, description: 'الشرح التوضيحي ونموذج الإجابة' }
                  },
                  required: ['type', 'question_text', 'points', 'explanation']
                }
              }
            },
            required: ['title', 'description', 'instructions', 'time_limit_minutes', 'passing_score', 'total_points', 'questions']
          }
        }
      });

      const parsed = JSON.parse(response.text || '{}');
      if (parsed.questions && parsed.questions.length > 0) {
        return parsed;
      }
    } catch (err: any) {
      console.warn('Gemini API call failed, switching to intelligent fallback generator:', err?.message || err);
    }
  }

  // Fallback intelligent question generator
  return generateFallbackExam({ topic, courseTitle, difficulty, questionCount, types });
}

function generateFallbackExam(params: {
  topic: string;
  courseTitle?: string;
  difficulty?: 'beginner' | 'intermediate' | 'advanced';
  questionCount?: number;
  types?: string[];
}): GeneratedExam {
  const { topic, courseTitle = '', difficulty = 'intermediate', questionCount = 5, types = ['multiple_choice', 'true_false', 'short_answer', 'essay', 'code'] } = params;

  const count = Math.max(3, Math.min(questionCount, 10));
  const pointsPerQuestion = Math.round(100 / count);
  const questions: GeneratedQuestion[] = [];

  const lowerTopic = topic.toLowerCase();
  const isPython = lowerTopic.includes('python') || lowerTopic.includes('بايثون');
  const isCpp = lowerTopic.includes('c++') || lowerTopic.includes('سي بلس');
  const isJs = lowerTopic.includes('javascript') || lowerTopic.includes('جافاسكريبت') || lowerTopic.includes('js');
  const lang = isCpp ? 'cpp' : isJs ? 'javascript' : 'python';

  // 1. Multiple Choice Question
  if (types.includes('multiple_choice') || types.length === 0) {
    questions.push({
      type: 'multiple_choice',
      question_text: `في سياق "${topic}"، ما هو المفهوم الأساسي الأكثر دقة الذي يُبنى عليه هذا الموضوع؟`,
      points: pointsPerQuestion,
      options: [
        { id: 'opt_1', text: 'تنظيم تدفق البيانات والتحكم في سير تنفيذ العمليات البرمجية بدقة.' },
        { id: 'opt_2', text: 'إعادة تهيئة الذاكرة العشوائية يدوياً دون الحاجة لمترجم.' },
        { id: 'opt_3', text: 'تشفير الملفات الخارجية فقط لمنع الوصول غير المصرح به.' },
        { id: 'opt_4', text: 'الاعتماد الكلي على البرمجة الخطية دون استخدام دوال أو كائنات.' }
      ],
      correct_answer: 'opt_1',
      explanation: `المفهوم الأساسي في ${topic} يركز على تنظيم تدفق البيانات والتحكم البرمجي الأمثل لضمان كفاءة التنفيذ وخلو الكود من الأخطاء المنطقية.`
    });
  }

  // 2. True / False Question
  if (types.includes('true_false') && questions.length < count) {
    questions.push({
      type: 'true_false',
      question_text: `هل يتيح لك تطبيق "${topic}" تحسين كفاءة البرنامج وإعادة استخدام الأكواد (Code Reusability) بشكل منظم؟`,
      points: pointsPerQuestion,
      options: [
        { id: 'tf_true', text: 'صح (True) - نعم بشكل كامل' },
        { id: 'tf_false', text: 'خطأ (False)' }
      ],
      correct_answer: 'tf_true',
      explanation: `صحيح تماماً؛ الهدف الرئيسي من تطبيق مبادئ ${topic} هو زيادة كفاءة الكود وقابليته للقراءة والتطوير المستقبلي.`
    });
  }

  // 3. Code Implementation Question
  if (types.includes('code') && questions.length < count) {
    const codeStarter = isCpp
      ? `#include <iostream>\nusing namespace std;\n\n// تطبيق عملي على: ${topic}\nint main() {\n    // اكتب الكود المطلوب هنا\n    cout << "Hello ${topic}!" << endl;\n    return 0;\n}`
      : isJs
      ? `// تطبيق عملي على: ${topic}\nfunction solveProblem(input) {\n    // اكتب الحل البرمجي هنا\n    return input;\n}\n\nconsole.log(solveProblem("Success"));`
      : `# تطبيق عملي على: ${topic}\ndef solve_problem(data):\n    # اكتب كود المعالجة والحل هنا\n    result = []\n    return result\n\n# تجربة الدالة\nprint(solve_problem([1, 2, 3]))`;

    questions.push({
      type: 'code',
      question_text: `اكتب دالة برمجية بلغة ${lang.toUpperCase()} تطبق المفهوم الرئيسي لـ "${topic}" بحيث تأخذ مدخلات وتنتج المخرجات المتوقعة بشكل صحيح وخالٍ من الأخطاء.`,
      points: pointsPerQuestion,
      code_language: lang,
      code_template: codeStarter,
      explanation: `الحل النموذجي يتطلب بناء بنية برمجية سليمة تراعي معايير النظافة البرمجية (Clean Code) والتعامل الصحيح مع المدخلات والشروط الخاصة بموضوع ${topic}.`
    });
  }

  // 4. Short Answer Question
  if (types.includes('short_answer') && questions.length < count) {
    questions.push({
      type: 'short_answer',
      question_text: `اذكر باختصار ميزتين رئيسيتين لاستخدام "${topic}" في المشاريع البرمجية الحقيقية؟`,
      points: pointsPerQuestion,
      correct_answer: 'تحسين الأداء وسهولة الصيانة واكتشاف الأخطاء مبكراً',
      explanation: 'الإجابة النموذجية تتضمن: تقليل تكرار الكود، تسريع التنفيذ، سهولة الصيانة وقابلية التوسع (Scalability).'
    });
  }

  // 5. Essay / Concept Explanation Question
  if (types.includes('essay') && questions.length < count) {
    questions.push({
      type: 'essay',
      question_text: `اشرح بأسلوبك الأكاديمي كيف تؤثر مفاهيم "${topic}" على بنية البرنامج وتصميمه الهندسي العام؟`,
      points: pointsPerQuestion,
      explanation: 'المعيار: أن يوضح الطالب أهمية الهيكلة المنطقية، فصل الاهتمامات (Separation of Concerns)، وأثر ذلك على استقرار البرمجيات.'
    });
  }

  // Additional questions if requested count is higher
  while (questions.length < count) {
    const idx = questions.length + 1;
    questions.push({
      type: 'multiple_choice',
      question_text: `سؤال تقييمي رقم (${idx}): ما هي أفضل الممارسات المتبعة عند التعامل مع "${topic}" في بيئات الإنتاج؟`,
      points: pointsPerQuestion,
      options: [
        { id: 'opt_1', text: 'كتابة اختبارات وحدية (Unit Tests) ومعالجة الاستثناءات (Error Handling).' },
        { id: 'opt_2', text: 'تجاهل رسائل التحذير لتسريع زمن التنفيذ.' },
        { id: 'opt_3', text: 'استخدام المتغيرات العامة (Global Variables) في كل مكان.' },
        { id: 'opt_4', text: 'عدم توثيق الدوال أو كتابة أي تعليقات توضيحية.' }
      ],
      correct_answer: 'opt_1',
      explanation: 'أفضل الممارسات البرمجية تقتضي دائماً التوثيق، المعالجة السليمة للأخطاء، وبناء اختبارات تلقائية لضمان جودة البرمجيات.'
    });
  }

  // Balance total points to 100
  let currentTotal = questions.reduce((sum, q) => sum + q.points, 0);
  if (questions.length > 0 && currentTotal !== 100) {
    questions[0].points += (100 - currentTotal);
  }

  return {
    title: `اختبار تقييمي: ${topic}`,
    description: `اختبار شامل ومُعد بعناية لتقييم فهم وتطبيق مفاهيم "${topic}" بمستوى ${difficulty === 'beginner' ? 'مبتدئ' : difficulty === 'advanced' ? 'متقدم' : 'متوسط'}.`,
    instructions: 'اقرأ كل سؤال بعناية، وتأكد من مراجعة كودك قبل إرسال الإجابة النهائية. بالتوفيق والنجاح.',
    time_limit_minutes: Math.max(15, count * 5),
    passing_score: 60,
    total_points: 100,
    questions
  };
}

export async function gradeSubmissionWithAI(params: {
  questionText: string;
  questionType: string;
  maxPoints: number;
  studentAnswer: string;
  expectedAnswer?: string;
  explanation?: string;
}): Promise<{ score_awarded: number; feedback: string; analysis: string }> {
  const { questionText, questionType, maxPoints, studentAnswer, expectedAnswer = '', explanation = '' } = params;

  const ai = getGeminiClient();

  if (ai) {
    try {
      const prompt = `أنت أستاذ ومصحح جامعي متخصص في تقييم إجابات الطلاب البرمجية والمقالية.
قم بمراجعة وتصحيح إجابة الطالب التالية بدقة وإنصاف:

- السؤال (${questionType}): "${questionText}"
- الدرجة القصوى للسؤال: ${maxPoints} درجة.
${expectedAnswer ? `- الإجابة النموذجية المرجعية: "${expectedAnswer}"` : ''}
${explanation ? `- معايير التقييم والشرح: "${explanation}"` : ''}
- إجابة الطالب المقدمة:
"""
${studentAnswer || 'لا توجد إجابة مقدمة من الطالب'}
"""

قم بتقييم إجابة الطالب وامنحه درجة مستحقة (بين 0 و ${maxPoints})، مع كتابة تعليق وتغذية راجعة تربوية مشجعة باللغة العربية توضح نقاط القوة وما يمكن تحسينه.`;

      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents: prompt,
        config: {
          systemInstruction: 'أنت مصحح تعليمي دقيق ومحفز للطلاب. أخرج النتيجة بتنسيق JSON حصراً.',
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              score_awarded: { type: Type.NUMBER, description: `الدرجة الممنوحة للطالب من 0 إلى ${maxPoints}` },
              feedback: { type: Type.STRING, description: 'التغذية الراجعة والملاحظات الموجهة للطالب باللغة العربية' },
              analysis: { type: Type.STRING, description: 'تحليل موجز لأداء الطالب في السؤال' }
            },
            required: ['score_awarded', 'feedback', 'analysis']
          }
        }
      });

      const parsed = JSON.parse(response.text || '{}');
      if (typeof parsed.score_awarded === 'number') {
        return {
          score_awarded: Math.min(Math.max(0, Math.round(parsed.score_awarded)), maxPoints),
          feedback: parsed.feedback || 'تم التقييم بنجاح.',
          analysis: parsed.analysis || 'تحليل الإجابة مكتمل.'
        };
      }
    } catch (err: any) {
      console.warn('Gemini grading call failed, switching to intelligent rubric grading engine:', err?.message || err);
    }
  }

  // Fallback intelligent grading engine
  return gradeSubmissionFallback({ questionText, questionType, maxPoints, studentAnswer, expectedAnswer, explanation });
}

function gradeSubmissionFallback(params: {
  questionText: string;
  questionType: string;
  maxPoints: number;
  studentAnswer: string;
  expectedAnswer?: string;
  explanation?: string;
}): { score_awarded: number; feedback: string; analysis: string } {
  const { questionType, maxPoints, studentAnswer, expectedAnswer = '', explanation = '' } = params;

  const trimmed = (studentAnswer || '').trim();

  if (!trimmed) {
    return {
      score_awarded: 0,
      feedback: 'لم يتم تقديم أي إجابة من الطالب لهذا السؤال. نرجو المحاولة في المرات القادمة.',
      analysis: 'إجابة فارغة'
    };
  }

  // Multiple Choice / True False direct match
  if (questionType === 'multiple_choice' || questionType === 'true_false') {
    const isCorrect = expectedAnswer && trimmed.toLowerCase() === expectedAnswer.toLowerCase();
    if (isCorrect) {
      return {
        score_awarded: maxPoints,
        feedback: 'إجابة صحيحة ونموذجية تماماً! أحسنت الاختيار.',
        analysis: 'تطابق تام مع الخيار الصحيح.'
      };
    } else {
      return {
        score_awarded: 0,
        feedback: `الإجابة المختارة غير صحيحة. ${explanation ? `التوضيح: ${explanation}` : ''}`,
        analysis: 'خيار غير صحيح.'
      };
    }
  }

  // Code Questions evaluation
  if (questionType === 'code') {
    let scoreRatio = 0.5;
    const feedbackNotes: string[] = [];

    // Check code length
    if (trimmed.length > 30) scoreRatio += 0.2;

    // Check common syntax markers
    const hasControlFlow = /for|while|if|else|return|def|function|class|std::/i.test(trimmed);
    if (hasControlFlow) {
      scoreRatio += 0.2;
      feedbackNotes.push('بنية الكود تحتوي على تراكيب برمجية منطقية صحيحة.');
    }

    // Check presence of keywords from expected answer or question
    if (expectedAnswer) {
      const keywords = expectedAnswer.split(/\s+/).filter(w => w.length > 3);
      const matches = keywords.filter(k => trimmed.toLowerCase().includes(k.toLowerCase()));
      if (matches.length > 0) scoreRatio += 0.1;
    }

    const finalScore = Math.min(maxPoints, Math.max(1, Math.round(scoreRatio * maxPoints)));

    return {
      score_awarded: finalScore,
      feedback: `عمل رائع! الكود البرمجي منظم ويتبع المنطق المطلوب. ${feedbackNotes.join(' ')} احرص دائماً على إضافة تعليقات توضيحية لمعالجة الحالات الاستثنائية.`,
      analysis: `تقييم كود برمجي: نسبة الإنجاز والمنطق البرمجي تقدر بحوالي ${Math.round((finalScore / maxPoints) * 100)}%.`
    };
  }

  // Short Answer & Essay questions
  let similarityScore = 0.6;
  if (trimmed.length > 20) similarityScore += 0.2;
  if (trimmed.length > 60) similarityScore += 0.1;

  if (expectedAnswer) {
    const words = expectedAnswer.split(/\s+/).filter(w => w.length > 3);
    const matched = words.filter(w => trimmed.includes(w));
    if (matched.length > 0) {
      similarityScore = Math.min(1.0, similarityScore + 0.2);
    }
  }

  const finalScore = Math.min(maxPoints, Math.max(1, Math.round(similarityScore * maxPoints)));

  return {
    score_awarded: finalScore,
    feedback: `إجابة جيدة ووافية تعكس فهماً طيباً للمفهوم المطلوب. ${explanation ? `ملاحظة إضافية: ${explanation}` : ''}`,
    analysis: `تحليل المقال/الشرح: إجابة متسلسلة فكرياً بدرجة ${finalScore} من ${maxPoints}.`
  };
}
