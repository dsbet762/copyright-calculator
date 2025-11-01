// Parse and load rules from rules.txt
let rulesData = [];

// Parse CSV line properly handling quoted fields
function parseCSVLine(line) {
    const result = [];
    let current = '';
    let inQuotes = false;
    
    for (let i = 0; i < line.length; i++) {
        const char = line[i];
        const nextChar = line[i + 1];
        
        if (char === '"') {
            if (inQuotes && nextChar === '"') {
                // Escaped quote
                current += '"';
                i++;
            } else {
                // Toggle quote state
                inQuotes = !inQuotes;
            }
        } else if (char === ',' && !inQuotes) {
            // Field separator
            result.push(current);
            current = '';
        } else {
            current += char;
        }
    }
    
    // Add the last field
    result.push(current);
    
    return result;
}

// Load and parse the rules.csv file
async function loadRules() {
    try {
        const response = await fetch('rules.csv?v=4');
        const text = await response.text();
        const lines = text.split('\n').filter(line => line.trim() !== '');
        
        // Parse header
        const headers = parseCSVLine(lines[0]).map(h => h.trim());
        
        console.log('Headers:', headers);
        
        // Parse data rows
        for (let i = 1; i < lines.length; i++) {
            const values = parseCSVLine(lines[i]);
            const row = {};
            
            for (let j = 0; j < headers.length; j++) {
                // Trim values and remove leading apostrophe if present (Excel text formatting)
                let val = (values[j] || '').trim();
                if (val.startsWith("'")) {
                    val = val.substring(1);
                }
                row[headers[j]] = val;
            }
            
            row.rowNumber = i + 1; // Store row number (1-indexed, matching spreadsheet)
            rulesData.push(row);
        }
        
        console.log('Loaded rules:', rulesData.length);
        console.log('Headers array:', headers);
        console.log('Row 2 (index 1):', rulesData[1]);
        console.log('Row 2 input_a:', `"${rulesData[1]['input_a']}"`);
        console.log('Row 2 input_c:', `"${rulesData[1]['input_c']}"`);
        console.log('Row 2 input_d:', `"${rulesData[1]['input_d']}"`);
        
        evaluateRules(); // Initial evaluation
    } catch (error) {
        console.error('Error loading rules:', error);
    }
}

// Clear radio button selection
function clearRadio(name) {
    const radios = document.querySelectorAll(`input[name="${name}"]`);
    radios.forEach(radio => radio.checked = false);
    evaluateRules();
}

// Get input values
function getInputValues() {
    const checkbox_e = document.getElementById('input_e_unknown');
    
    const values = {
        input_a: document.getElementById('input_a').value,
        input_b: document.getElementById('input_b').value,
        input_c: document.getElementById('input_c_unpublished').checked ? 'unpublished' : document.getElementById('input_c').value,
        input_d: document.querySelector('input[name="input_d"]:checked')?.value || '',
        input_e: document.getElementById('input_e_unknown')?.checked ? 'Unknown' : document.getElementById('input_e').value,
        input_f: document.querySelector('input[name="input_f"]:checked')?.value || '',
        input_g: document.querySelector('input[name="input_g"]:checked')?.value || '',
        input_h: document.querySelector('input[name="input_h"]:checked')?.value || '',
        input_i: document.querySelector('input[name="input_i"]:checked')?.value || '',
        input_j: document.querySelector('input[name="input_j"]:checked')?.value || '',
        input_k: document.querySelector('input[name="input_k"]:checked')?.value || '',
        input_l: document.querySelector('input[name="input_l"]:checked')?.value || ''
    };
    
    console.log('User inputs:', values);
    console.log('input_d specifically:', values.input_d, 'Type:', typeof values.input_d);
    return values;
}

// Check if a value matches a rule cell
function matchesCell(userValue, ruleCell) {
    // Empty rule cell = don't care
    if (ruleCell === '') return true;
    
    // [required] means the user must NOT have entered a value
    if (ruleCell === '[required]') {
        return userValue === '';
    }
    
    // Exact match (for non-numeric values)
    if (userValue === ruleCell) {
        console.log(`Exact match: "${userValue}" === "${ruleCell}"`);
        return true;
    }
    
    // Numeric range matching
    if (userValue !== '' && !isNaN(userValue)) {
        const numValue = parseInt(userValue);
        
        // Check for "X or greater"
        if (ruleCell.includes('or greater')) {
            const threshold = parseInt(ruleCell);
            return numValue >= threshold;
        }
        
        // Check for ranges like "0 to 1963"
        if (ruleCell.includes(' to ')) {
            const [min, max] = ruleCell.split(' to ').map(s => parseInt(s.trim()));
            return numValue >= min && numValue <= max;
        }
        
        // Check for ranges like "1923-1946"
        if (ruleCell.includes('-') && ruleCell.match(/^\d+-\d+$/)) {
            const [min, max] = ruleCell.split('-').map(s => parseInt(s.trim()));
            return numValue >= min && numValue <= max;
        }
        
        // Exact numeric match
        if (!isNaN(ruleCell)) {
            return numValue === parseInt(ruleCell);
        }
    }
    
    return false;
}

// Find the applicable rule
function findApplicableRule(userInputs) {
    const inputKeys = [
        'input_a',
        'input_b',
        'input_c',
        'input_d',
        'input_e',
        'input_f',
        'input_g',
        'input_h',
        'input_i',
        'input_j',
        'input_k',
        'input_l'
    ];
    
    let candidatesWithoutRequired = [];
    let candidatesWithRequired = [];
    
    for (let rule of rulesData) {
        let matches = true;
        let hasRequired = false;
        let debugInfo = [];
        
        for (let i = 0; i < inputKeys.length; i++) {
            const key = inputKeys[i];
            const inputKey = 'input_' + String.fromCharCode(97 + i); // input_a, input_b, etc.
            const ruleValue = rule[key];
            const userValue = userInputs[inputKey];
            
            debugInfo.push(`${inputKey}: user="${userValue}" rule="${ruleValue}"`);
            
            if (ruleValue === '[required]') {
                hasRequired = true;
                if (userValue !== '') {
                    matches = false;
                    debugInfo.push(`FAIL: ${inputKey} should be empty but is "${userValue}"`);
                    break;
                }
            } else if (ruleValue !== '') {
                if (!matchesCell(userValue, ruleValue)) {
                    matches = false;
                    debugInfo.push(`FAIL: ${inputKey} user="${userValue}" doesn't match rule="${ruleValue}"`);
                    break;
                }
            }
        }
        
        // Log first few rows for debugging
        if (rule.rowNumber <= 5) {
            console.log(`Row ${rule.rowNumber} ${matches ? 'MATCHES' : 'NO MATCH'}:`, debugInfo.slice(0, 5));
        }
        
        if (matches) {
            console.log(`Row ${rule.rowNumber} MATCHED!`);
            if (hasRequired) {
                candidatesWithRequired.push(rule);
            } else {
                candidatesWithoutRequired.push(rule);
            }
        }
    }
    
    // Priority: lowest row without [required], then lowest row with [required]
    console.log('Candidates without [required]:', candidatesWithoutRequired.map(r => r.rowNumber));
    console.log('Candidates with [required]:', candidatesWithRequired.map(r => r.rowNumber));
    
    if (candidatesWithoutRequired.length > 0) {
        return candidatesWithoutRequired[0];
    } else if (candidatesWithRequired.length > 0) {
        return candidatesWithRequired[0];
    }
    
    return null;
}

// Helper function to convert IF() to ternary while handling nested functions
function convertIFToTernary(expr) {
    // Find IF( statements and convert them to ternary operators
    let depth = 0;
    let startPos = -1;
    let args = [];
    let currentArg = '';
    
    for (let i = 0; i < expr.length; i++) {
        if (expr[i] === '(' && (i === 0 || expr.substring(Math.max(0, i-2), i+1) !== 'IF(')) {
            depth++;
            currentArg += expr[i];
        } else if (expr[i] === ')') {
            if (depth > 0) {
                depth--;
                currentArg += expr[i];
            } else if (startPos >= 0) {
                // End of IF statement
                args.push(currentArg);
                if (args.length === 3) {
                    const ternary = `(${args[0]} ? ${args[1]} : ${args[2]})`;
                    return expr.substring(0, startPos) + ternary + convertIFToTernary(expr.substring(i + 1));
                }
            }
        } else if (expr[i] === ',' && depth === 0 && startPos >= 0) {
            args.push(currentArg);
            currentArg = '';
        } else {
            if (startPos < 0 && expr.substring(i, i + 3) === 'IF(') {
                startPos = i;
                i += 2; // Skip 'IF('
                currentArg = '';
            } else {
                currentArg += expr[i];
            }
        }
    }
    
    return expr;
}

// Evaluate Excel-like formulas
function evaluateFormula(formula, inputs, outputA = null) {
    // Replace input references
    let expr = formula;
    
    // Replace YEAR(TODAY()) with current year
    const currentYear = new Date().getFullYear();
    expr = expr.replace(/YEAR\(TODAY\(\)\)/g, currentYear);
    
    // Replace TODAY() with current date
    expr = expr.replace(/TODAY\(\)/g, `new Date()`);
    
    // Replace DATE function
    expr = expr.replace(/DATE\((\d+),(\d+),(\d+)\)/g, 'new Date($1, $2-1, $3)');
    
    // Replace input references
    expr = expr.replace(/input_a/g, `"${inputs.input_a}"`);
    expr = expr.replace(/input_b/g, inputs.input_b || '0');
    expr = expr.replace(/input_c/g, inputs.input_c === 'unpublished' ? '0' : (inputs.input_c || '0'));
    expr = expr.replace(/input_d/g, `"${inputs.input_d}"`);
    expr = expr.replace(/input_e/g, inputs.input_e || '0');
    
    // Replace output_a reference (for output_b formulas)
    if (outputA !== null) {
        expr = expr.replace(/output_a/g, outputA);
    }
    
    // Replace Excel functions with JavaScript equivalents
    expr = expr.replace(/MIN\(/g, 'Math.min(');
    expr = expr.replace(/MAX\(/g, 'Math.max(');
    
    // Handle IF conditions - convert Excel IF(condition, true_val, false_val) to JS ternary
    expr = convertIFToTernary(expr);
    
    // Convert comparison operators
    expr = expr.replace(/<>/g, '!==');
    expr = expr.replace(/<=/g, '<=');
    expr = expr.replace(/>=/g, '>=');
    expr = expr.replace(/</g, '<');
    expr = expr.replace(/>/g, '>');
    
    try {
        const result = eval(expr);
        return result;
    } catch (e) {
        console.error('Formula evaluation error:', e, 'Formula:', formula, 'Expression:', expr);
        return formula;
    }
}

// Process output value (handle formulas in brackets)
function processOutput(outputValue, inputs, outputA = null) {
    if (!outputValue) return '';
    
    console.log('Processing output:', outputValue);
    
    // Check if the entire output is a formula (starts with =)
    if (outputValue.startsWith('=')) {
        const formula = outputValue.substring(1);
        return evaluateFormula(formula, inputs, outputA);
    }
    
    // Check if output contains {input_X + Y} pattern and replace ALL occurrences
    // These are the ONLY formulas that should be evaluated
    let processedValue = outputValue;
    let bracketMatch;
    while ((bracketMatch = processedValue.match(/\{([^}]+)\}/)) !== null) {
        const expr = bracketMatch[1];
        console.log('Found curly brace formula:', expr);
        const result = evaluateFormula(expr, inputs, outputA);
        console.log('Evaluated to:', result);
        processedValue = processedValue.replace(/\{([^}]+)\}/, result);
    }
    
    console.log('Final processed value:', processedValue);
    // Square brackets [...] are NOT formulas - they're just display text
    return processedValue;
}

// Show/hide conditional inputs based on context
function updateConditionalInputs(userInputs) {
    // Input I: Show when publication year is 1989
    const showI = userInputs.input_c === '1989';
    document.getElementById('input_i_group').style.display = showI ? 'block' : 'none';
    
    // Input J: Show for sound recordings with specific publication year (1972)
    const showJ = userInputs.input_a === 'sound recording' && userInputs.input_c === '1972';
    document.getElementById('input_j_group').style.display = showJ ? 'block' : 'none';
    
    // Input K: Show for architectural work with creation year 1990
    const showK = userInputs.input_a === 'architectural work' && userInputs.input_b === '1990';
    document.getElementById('input_k_group').style.display = showK ? 'block' : 'none';
    
    // Input L: Show for architectural work with specific conditions
    const showL = userInputs.input_a === 'architectural work' && userInputs.input_b === '1990' && userInputs.input_c === '1990';
    document.getElementById('input_l_group').style.display = showL ? 'block' : 'none';
}

// Evaluate rules and update outputs
function evaluateRules() {
    const userInputs = getInputValues();
    console.log('User inputs:', userInputs);
    console.log('input_e value:', userInputs.input_e, 'Type:', typeof userInputs.input_e);
    updateConditionalInputs(userInputs);
    
    // Validate that publication year is not before creation year
    const creationYear = userInputs.input_b;
    const publicationYear = userInputs.input_c;
    
    // Only validate if both are 4-digit years and publication year is not "unpublished"
    if (creationYear && publicationYear && 
        creationYear.length === 4 && publicationYear.length === 4 &&
        publicationYear !== 'unpublished') {
        const creationYearNum = parseInt(creationYear);
        const publicationYearNum = parseInt(publicationYear);
        
        if (publicationYearNum < creationYearNum) {
            document.getElementById('output_a').textContent = 'Error: Publication year cannot be before creation year';
            document.getElementById('output_b').textContent = '-';
            document.getElementById('output_c').textContent = '-';
            document.getElementById('output_d').textContent = '-';
            return;
        }
    }
    
    const rule = findApplicableRule(userInputs);
    
    if (rule) {
        console.log('Matched rule:', rule.rowNumber, rule);
        
        // Process output_a
        const outputAValue = processOutput(rule['output_a'], userInputs);
        document.getElementById('output_a').textContent = outputAValue || '-';
        
        // Process output_b (may depend on output_a)
        let outputANumeric = null;
        if (outputAValue && !isNaN(outputAValue)) {
            outputANumeric = parseInt(outputAValue);
        }
        const outputBValue = processOutput(rule['output_b'], userInputs, outputANumeric);
        
        // Apply color formatting to output_b based on content
        const outputBElement = document.getElementById('output_b');
        if (outputBValue === 'Public domain') {
            outputBElement.innerHTML = '<span class="public-domain">Public domain</span>';
        } else if (outputBValue === 'Copyright protected') {
            outputBElement.innerHTML = '<span class="copyright-protected">Copyright protected</span>';
        } else {
            outputBElement.textContent = outputBValue || '-';
        }
        
        // Process output_c and output_d (no formulas typically)
        const outputC = rule['output_c'];
        
        // Find the actual authority key in case there's a mismatch
        const ruleKeys = Object.keys(rule);
        const authorityKey = ruleKeys.find(k => k.includes('output_d'));
        const outputD = rule[authorityKey] || rule['output_d'];
        
        console.log('Output C:', `"${outputC}"`);
        console.log('Authority key:', `"${authorityKey}"`);
        console.log('Output D:', `"${outputD}"`);
        document.getElementById('output_c').textContent = outputC || '-';
        document.getElementById('output_d').textContent = outputD || '-';
        
        // Highlight required input labels when output_a starts with "Need input:"
        highlightRequiredInputs(rule, outputAValue);
    } else {
        console.log('No matching rule found');
        document.getElementById('output_a').textContent = '-';
        document.getElementById('output_b').textContent = '-';
        document.getElementById('output_c').textContent = '-';
        document.getElementById('output_d').textContent = '-';
        
        // Clear any highlights when no rule matches
        document.querySelectorAll('.input-group label[for]').forEach(label => {
            label.classList.remove('highlight');
        });
    }
}

function highlightRequiredInputs(rule, outputA) {
    // Remove all existing highlights first
    document.querySelectorAll('.input-group label[for]').forEach(label => {
        label.classList.remove('highlight');
    });
    document.querySelectorAll('.label-with-button label').forEach(label => {
        label.classList.remove('highlight');
    });

    if (!rule) return;

    // Check each input field for [required] in the rule and highlight them
    const inputFields = ['input_a', 'input_b', 'input_c', 'input_d', 'input_e', 
                         'input_f', 'input_g', 'input_h', 'input_i', 'input_j', 
                         'input_k', 'input_l'];
    
    inputFields.forEach(inputName => {
        if (rule[inputName] === '[required]') {
            // Try to find label with for attribute first
            let label = document.querySelector(`label[for="${inputName}"]`);
            
            // If not found, look for the label in the parent input-group
            if (!label) {
                // For radio buttons, find the input-group containing inputs with this name
                const radioInput = document.querySelector(`input[name="${inputName}"]`);
                if (radioInput) {
                    const inputGroup = radioInput.closest('.input-group');
                    if (inputGroup) {
                        label = inputGroup.querySelector('.label-with-button label');
                    }
                }
            }
            
            if (label) {
                label.classList.add('highlight');
            }
        }
    });
}

// Event listeners
document.addEventListener('DOMContentLoaded', () => {
    loadRules();
    
    // Add event listeners to all inputs
    document.getElementById('input_a').addEventListener('change', evaluateRules);
    document.getElementById('input_b').addEventListener('input', evaluateRules);
    document.getElementById('input_c').addEventListener('input', evaluateRules);
    document.getElementById('input_c_unpublished').addEventListener('change', (e) => {
        if (e.target.checked) {
            document.getElementById('input_c').disabled = true;
            document.getElementById('input_c').value = '';
        } else {
            document.getElementById('input_c').disabled = false;
        }
        evaluateRules();
    });
    
    // Add event listeners to input_d radio buttons
    document.querySelectorAll('input[name="input_d"]').forEach(radio => {
        radio.addEventListener('change', evaluateRules);
    });
    
    document.getElementById('input_e').addEventListener('input', evaluateRules);
    document.getElementById('input_e_unknown').addEventListener('change', (e) => {
        if (e.target.checked) {
            document.getElementById('input_e').disabled = true;
            document.getElementById('input_e').value = '';
        } else {
            document.getElementById('input_e').disabled = false;
        }
        evaluateRules();
    });
    
    // Radio buttons
    document.querySelectorAll('input[type="radio"]').forEach(radio => {
        radio.addEventListener('change', evaluateRules);
    });
    
    // Clear All button
    document.getElementById('clearAllBtn').addEventListener('click', clearAllInputs);
});

function clearAllInputs() {
    // Reset dropdowns to first option
    document.getElementById('input_a').value = 'general work';
    
    // Clear text inputs
    document.getElementById('input_b').value = '';
    document.getElementById('input_c').value = '';
    document.getElementById('input_c').disabled = false;
    document.getElementById('input_e').value = '';
    document.getElementById('input_e').disabled = false;
    
    // Uncheck checkboxes
    document.getElementById('input_c_unpublished').checked = false;
    document.getElementById('input_e_unknown').checked = false;
    
    // Clear all radio buttons
    document.querySelectorAll('input[type="radio"]').forEach(radio => {
        radio.checked = false;
    });
    
    // Re-evaluate to update outputs
    evaluateRules();
}
