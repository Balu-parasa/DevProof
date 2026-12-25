const parser = require('@babel/parser');

function scanCode(code) {
  const text = String(code || '');
  const lines = text.split(/\r?\n/);
  const findings = [];
  let syntaxError = null;
  let ast = null;

  try {
    ast = parser.parse(text, {
      sourceType: 'unambiguous',
      plugins: ['jsx', 'typescript']
    });
  } catch (err) {
    const lineNum = err.loc?.line || 1;
    syntaxError = err.message || 'Syntax error';
    findings.push({
      rule: 'Syntax error',
      line: lineNum,
      severity: 'High',
      suggestedFix: `Fix syntax error: ${syntaxError}`
    });
  }

  const secretPattern =
    /(?:api[_-]?key|secret|password|passwd|token|auth[_-]?token|private[_-]?key)\s*[:=]\s*['"`][^'"`]{4,}['"`]|(?:sk-[a-zA-Z0-9]{10,}|AIza[0-9A-Za-z\-_]{20,}|ghp_[0-9A-Za-z]{20,})/i;
  const evalPattern = /\b(?:eval\s*\(|new\s+Function\s*\()/;
  const domXssPattern = /\.(?:innerHTML|outerHTML)\s*=|dangerouslySetInnerHTML/;
  const reqInputPattern = /\breq\.(?:body|query|params)\b/;
  const validationPattern =
    /\b(?:validate|schema|zod|joi|yup|express-validator|typeof|Array\.isArray|isValid|trim\(\)|parseInt|Number\(|if\s*\(\s*!)/i;

  const hasTryCatchOrDotCatch = /\btry\s*\{|\.\s*catch\s*\(/.test(text);
  const hasValidationAnywhere = validationPattern.test(text);
  const hasAsyncAnywhere = /\basync\b/.test(text);
  const hasReqInputAnywhere = reqInputPattern.test(text);
  const hasAuthAnywhere = /\b(?:auth|jwt|verify|bearer|session|req\.user)\b/i.test(text);
  const hasRouteAnywhere = /(?:app|router)\.(?:get|post|put|patch|delete)\s*\(/i.test(text);

  const secretLines = [];
  const errorHandlingLines = [];
  const inputValidationLines = [];

  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;

    if (secretPattern.test(lineText)) {
      secretLines.push(lineNum);
      findings.push({
        rule: 'Hardcoded secret',
        line: lineNum,
        severity: 'High',
        suggestedFix: 'Move secrets to environment variables (process.env.*) and never commit them.'
      });
    }

    if (evalPattern.test(lineText)) {
      findings.push({
        rule: 'Dynamic code execution (eval / new Function)',
        line: lineNum,
        severity: 'High',
        suggestedFix: 'Avoid eval() and new Function(); use safe parsing or explicit logic instead.'
      });
    }

    if (domXssPattern.test(lineText)) {
      findings.push({
        rule: 'Unsafe HTML injection (innerHTML / dangerouslySetInnerHTML)',
        line: lineNum,
        severity: 'High',
        suggestedFix: 'Use textContent or sanitize HTML with a trusted sanitizer before rendering.'
      });
    }

    if (/\basync\b/.test(lineText) && !hasTryCatchOrDotCatch) {
      errorHandlingLines.push(lineNum);
      findings.push({
        rule: 'Async code without error handling',
        line: lineNum,
        severity: 'Medium',
        suggestedFix: 'Wrap awaited operations in try/catch or attach a .catch() handler.'
      });
    }

    if (reqInputPattern.test(lineText) && !hasValidationAnywhere) {
      inputValidationLines.push(lineNum);
      findings.push({
        rule: 'Unvalidated request input',
        line: lineNum,
        severity: 'Medium',
        suggestedFix: 'Validate and sanitize req.body, req.query, and req.params before using them.'
      });
    }
  });

  let riskLevel = 'Low';
  if (findings.some((f) => f.severity === 'High')) {
    riskLevel = 'High';
  } else if (findings.some((f) => f.severity === 'Medium')) {
    riskLevel = 'Medium';
  }

  const autoChecklist = [
    {
      item: 'input validation',
      result: inputValidationLines.length > 0
        ? 'Needs review'
        : hasReqInputAnywhere
        ? 'No issue found'
        : 'Not applicable',
      lines: inputValidationLines
    },
    {
      item: 'authentication',
      result: hasAuthAnywhere || hasRouteAnywhere ? 'No issue found' : 'Not applicable',
      lines: []
    },
    {
      item: 'no exposed secrets',
      result: secretLines.length > 0 ? 'Needs review' : 'No issue found',
      lines: secretLines
    },
    {
      item: 'error handling',
      result: errorHandlingLines.length > 0
        ? 'Needs review'
        : hasAsyncAnywhere || hasTryCatchOrDotCatch
        ? 'No issue found'
        : 'Not applicable',
      lines: errorHandlingLines
    }
  ];

  return { findings, riskLevel, syntaxError, autoChecklist, ast };
}

function walkAst(node, visitor) {
  if (!node || typeof node !== 'object') return;
  visitor(node);
  for (const key of Object.keys(node)) {
    const val = node[key];
    if (Array.isArray(val)) {
      val.forEach((child) => walkAst(child, visitor));
    } else if (val && typeof val.type === 'string') {
      walkAst(val, visitor);
    }
  }
}

function generateAssist(code, ast) {
  const text = String(code || '');
  const functions = [];
  const imports = [];
  const routes = [];

  const addUnique = (arr, val) => {
    if (val && !arr.includes(val)) arr.push(val);
  };

  if (ast) {
    walkAst(ast, (node) => {
      if (node.type === 'ImportDeclaration' && node.source?.value) {
        addUnique(imports, node.source.value);
      }
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'Identifier' &&
        node.callee.name === 'require' &&
        node.arguments?.[0]?.type === 'StringLiteral'
      ) {
        addUnique(imports, node.arguments[0].value);
      }
      if (node.type === 'FunctionDeclaration' && node.id?.name) {
        addUnique(functions, node.id.name);
      }
      if (
        node.type === 'VariableDeclarator' &&
        node.id?.type === 'Identifier' &&
        (node.init?.type === 'ArrowFunctionExpression' || node.init?.type === 'FunctionExpression')
      ) {
        addUnique(functions, node.id.name);
      }
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'MemberExpression' &&
        node.callee.object?.type === 'Identifier' &&
        ['app', 'router'].includes(node.callee.object.name) &&
        node.callee.property?.type === 'Identifier' &&
        ['get', 'post', 'put', 'patch', 'delete'].includes(node.callee.property.name.toLowerCase()) &&
        node.arguments?.[0]?.type === 'StringLiteral'
      ) {
        addUnique(routes, `${node.callee.property.name.toUpperCase()} ${node.arguments[0].value}`);
      }
    });
  } else {
    const fnRegex = /(?:async\s+)?function\s+([a-zA-Z0-9_$]+)\s*\(|(?:const|let|var)\s+([a-zA-Z0-9_$]+)\s*=\s*(?:async\s*)?\([^)]*\)\s*=>/g;
    let match;
    while ((match = fnRegex.exec(text)) !== null) {
      addUnique(functions, match[1] || match[2]);
    }
    const importRegex = /(?:import\s+.*?\s+from\s+['"]([^'"]+)['"]|require\(\s*['"]([^'"]+)['"]\s*\))/g;
    while ((match = importRegex.exec(text)) !== null) {
      addUnique(imports, match[1] || match[2]);
    }
    const routeRegex = /(?:app|router)\.(get|post|put|patch|delete)\(\s*['"]([^'"]+)['"]/gi;
    while ((match = routeRegex.exec(text)) !== null) {
      addUnique(routes, `${match[1].toUpperCase()} ${match[2]}`);
    }
  }

  const suggestedTests = [];
  if (routes.length > 0) {
    routes.slice(0, 2).forEach((r) => {
      suggestedTests.push({
        input: `Valid request to ${r}`,
        expected: 'Returns 2xx status with expected JSON payload'
      });
      suggestedTests.push({
        input: `Missing or invalid parameters to ${r}`,
        expected: 'Returns 400 Bad Request with validation message'
      });
    });
  } else if (functions.length > 0) {
    functions.slice(0, 2).forEach((fn) => {
      suggestedTests.push({
        input: `Call ${fn}() with valid arguments`,
        expected: 'Returns expected output without throwing'
      });
      suggestedTests.push({
        input: `Call ${fn}() with null, undefined, or empty input`,
        expected: 'Handles edge case gracefully or throws controlled error'
      });
    });
  } else {
    suggestedTests.push({
      input: 'Standard valid input',
      expected: 'Executes as intended with expected output'
    });
  }

  if (suggestedTests.length < 3) {
    suggestedTests.push({
      input: 'Unauthorized or malformed input',
      expected: 'Rejects safely without exposing internal details'
    });
  }

  return {
    explanationOutline: { functions, imports, routes },
    suggestedTests: suggestedTests.slice(0, 4)
  };
}

function analyzeCode(code) {
  const { findings, riskLevel, syntaxError, autoChecklist, ast } = scanCode(code);
  const { explanationOutline, suggestedTests } = generateAssist(code, ast);
  return {
    findings,
    riskLevel,
    syntaxError,
    autoChecklist,
    explanationOutline,
    suggestedTests
  };
}

module.exports = { analyzeCode, scanCode, generateAssist };
