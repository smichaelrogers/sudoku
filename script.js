const views = {
  menu: document.getElementById('main-menu'),
  game: document.getElementById('game-view')
};

const UI = {
  btnNewGame: document.getElementById('btn-new-game'),
  btnBack: document.getElementById('btn-back'),
  btnReset: document.getElementById('btn-reset'),
  btnHint: document.getElementById('btn-hint'),
  btnValidate: document.getElementById('btn-validate'),
  board: document.getElementById('sudoku-board'),
  difficultySelect: document.getElementById('difficulty-select'),
  themeSelect: document.getElementById('theme-select'),
  displayDifficulty: document.getElementById('display-difficulty'),
  modeToggle: document.getElementById('input-mode-toggle'),
  numpadBtns: document.querySelectorAll('.num-btn')
};

let state = {
  difficulty: 'medium', // easy, medium, hard
  isPencilMode: false,
  selectedIdx: null,
  solution: [], // 81 length array (1-9)
  board: [], // 81 length array (1-9 or null)
  given: [], // 81 length array (boolean)
  pencilMarks: Array(81).fill(null).map(() => new Set()),
  cells: [], // DOM elements
  history: [] // for undo
};

function init() {
  UI.themeSelect.addEventListener('change', (e) => {
    document.body.setAttribute('data-theme', e.target.value);
  });

  UI.btnNewGame.addEventListener('click', startGame);
  UI.btnBack.addEventListener('click', () => switchView('menu'));

  UI.btnReset.addEventListener('click', resetBoard);
  UI.btnValidate.addEventListener('click', validateBoard);
  UI.btnHint.addEventListener('click', giveHint);
  UI.modeToggle.addEventListener('change', (e) => {
    state.isPencilMode = e.target.checked;
  });

  UI.numpadBtns.forEach(btn => {
    btn.addEventListener('click', () => {
      const val = btn.getAttribute('data-val');
      handleInput(val === 'clear' ? null : parseInt(val));
    });
  });

  document.addEventListener('keydown', handleKeydown);

  createBoardDOM();
}

function switchView(viewName) {
  Object.values(views).forEach(v => v.classList.remove('active'));
  views[viewName].classList.add('active');
}

function startGame() {
  state.difficulty = UI.difficultySelect.value;
  UI.displayDifficulty.textContent = state.difficulty;
  
  generatePuzzle(state.difficulty);
  switchView('game');
  renderBoard();
}

function resetBoard() {
  for (let i = 0; i < 81; i++) {
    if (!state.given[i]) {
      state.board[i] = null;
      state.pencilMarks[i].clear();
    }
  }
  state.selectedIdx = null;
  renderBoard();
}

function createBoardDOM() {
  UI.board.innerHTML = '';
  state.cells = [];
  for (let i = 0; i < 81; i++) {
    const cell = document.createElement('div');
    cell.className = 'cell';
    cell.addEventListener('mousedown', () => selectCell(i));
    UI.board.appendChild(cell);
    state.cells.push(cell);
  }
}

function selectCell(idx) {
  state.selectedIdx = idx;
  renderBoard();
}

function handleInput(val) {
  if (state.selectedIdx === null) return;
  if (state.given[state.selectedIdx]) return;

  const idx = state.selectedIdx;

  if (val === null) {
    state.board[idx] = null;
    state.pencilMarks[idx].clear();
  } else {
    if (state.isPencilMode) {
      state.board[idx] = null; // Clear main value if setting pencil
      if (state.pencilMarks[idx].has(val)) {
        state.pencilMarks[idx].delete(val);
      } else {
        state.pencilMarks[idx].add(val);
      }
    } else {
      state.board[idx] = val;
      state.pencilMarks[idx].clear();
      autoRemovePencilMarks(idx, val);
    }
  }
  
  state.cells.forEach(c => c.classList.remove('error'));
  renderBoard();
}

function handleKeydown(e) {
  if (!views.game.classList.contains('active')) return;

  if (state.selectedIdx !== null) {
    let r = Math.floor(state.selectedIdx / 9);
    let c = state.selectedIdx % 9;
    
    if (e.key === 'ArrowUp') r = (r - 1 + 9) % 9;
    if (e.key === 'ArrowDown') r = (r + 1) % 9;
    if (e.key === 'ArrowLeft') c = (c - 1 + 9) % 9;
    if (e.key === 'ArrowRight') c = (c + 1) % 9;
    
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)) {
      selectCell(r * 9 + c);
      e.preventDefault();
      return;
    }
  }

  if (e.key >= '1' && e.key <= '9') {
    handleInput(parseInt(e.key));
  } else if (e.key === 'Backspace' || e.key === 'Delete') {
    handleInput(null);
  } else if (e.key.toLowerCase() === 'p') {
    UI.modeToggle.checked = !UI.modeToggle.checked;
    state.isPencilMode = UI.modeToggle.checked;
  }
}

function autoRemovePencilMarks(idx, val) {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;

  for (let i = 0; i < 81; i++) {
    if (i === idx) continue;
    const ir = Math.floor(i / 9);
    const ic = i % 9;
    
    // Check row, col, block
    if (ir === r || ic === c || (ir >= br && ir < br + 3 && ic >= bc && ic < bc + 3)) {
      state.pencilMarks[i].delete(val);
    }
  }
}

function generatePuzzle(difficulty) {
  // 1. Generate full solved board
  state.solution = Array(81).fill(null);
  fillBoard(state.solution);

  // 2. Remove cells based on difficulty
  // Easy: keep ~38, Medium: keep ~30, Hard: keep ~25
  let cellsToKeep = 38;
  if (difficulty === 'medium') cellsToKeep = 30;
  if (difficulty === 'hard') cellsToKeep = 25;
  
  const cellsToRemove = 81 - cellsToKeep;
  
  state.board = [...state.solution];
  state.given = Array(81).fill(true);
  
  // Create a randomized order of indices
  const indices = Array.from({length: 81}, (_, i) => i);
  for (let i = indices.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [indices[i], indices[j]] = [indices[j], indices[i]];
  }

  // Remove cells (simple random removal, todo: true unique puzzle generation)
  // todo: check if removal leads to multiple solutions.
  for (let i = 0; i < cellsToRemove; i++) {
    const idx = indices[i];
    state.board[idx] = null;
    state.given[idx] = false;
  }

  state.pencilMarks = Array(81).fill(null).map(() => new Set());
  state.selectedIdx = null;
}

function fillBoard(board) {
  for (let i = 0; i < 81; i++) {
    if (board[i] === null) {
      const nums = [1, 2, 3, 4, 5, 6, 7, 8, 9];
      for (let j = nums.length - 1; j > 0; j--) {
        const k = Math.floor(Math.random() * (j + 1));
        [nums[j], nums[k]] = [nums[k], nums[j]];
      }

      for (let val of nums) {
        if (isValid(board, i, val)) {
          board[i] = val;
          if (fillBoard(board)) return true;
          board[i] = null;
        }
      }
      return false;
    }
  }
  return true;
}

function isValid(board, idx, val) {
  const r = Math.floor(idx / 9);
  const c = idx % 9;
  const br = Math.floor(r / 3) * 3;
  const bc = Math.floor(c / 3) * 3;

  for (let i = 0; i < 81; i++) {
    if (board[i] === val && i !== idx) {
      const ir = Math.floor(i / 9);
      const ic = i % 9;
      if (ir === r || ic === c || (ir >= br && ir < br + 3 && ic >= bc && ic < bc + 3)) {
        return false;
      }
    }
  }
  return true;
}

function validateBoard() {
  let hasErrors = false;
  for (let i = 0; i < 81; i++) {
    if (state.board[i] !== null && state.board[i] !== state.solution[i]) {
      state.cells[i].classList.add('error');
      hasErrors = true;
    } else {
      state.cells[i].classList.remove('error');
    }
  }
  
  if (!hasErrors) {
    if (state.board.every((val, i) => val === state.solution[i])) {
      setTimeout(() => alert('complete'), 100);
    }
  }
}

function giveHint() {
  if (state.selectedIdx === null || state.given[state.selectedIdx]) return;
  const idx = state.selectedIdx;
  const correctVal = state.solution[idx];
  
  state.board[idx] = correctVal;
  state.pencilMarks[idx].clear();
  autoRemovePencilMarks(idx, correctVal);
  state.cells.forEach(c => c.classList.remove('error'));
  renderBoard();
}

function renderBoard() {
  for (let i = 0; i < 81; i++) {
    const cell = state.cells[i];
    const val = state.board[i];
    
    cell.className = 'cell';
    
    if (state.given[i]) cell.classList.add('given');
    else if (val !== null) cell.classList.add('input');

    if (state.selectedIdx !== null) {
      if (i === state.selectedIdx) {
        cell.classList.add('selected');
      } else {
        // Highlight row, col, block
        const sr = Math.floor(state.selectedIdx / 9);
        const sc = state.selectedIdx % 9;
        const ir = Math.floor(i / 9);
        const ic = i % 9;
        const sbr = Math.floor(sr / 3) * 3;
        const sbc = Math.floor(sc / 3) * 3;
        
        if (ir === sr || ic === sc || (ir >= sbr && ir < sbr + 3 && ic >= sbc && ic < sbc + 3)) {
          cell.classList.add('highlight');
        }
        
        const selectedVal = state.board[state.selectedIdx];
        if (selectedVal !== null && val === selectedVal) {
          cell.classList.add('selected');
        }
      }
    }

    if (val !== null) {
      cell.innerHTML = `<span class="cell-value">${val}</span>`;
    } else if (state.pencilMarks[i].size > 0) {
      let pencilHTML = '<div class="pencil-marks">';
      for (let p = 1; p <= 9; p++) {
        if (state.pencilMarks[i].has(p)) {
          pencilHTML += `<div class="pencil-mark">${p}</div>`;
        } else {
          pencilHTML += `<div></div>`;
        }
      }
      pencilHTML += '</div>';
      cell.innerHTML = pencilHTML;
    } else {
      cell.innerHTML = '';
    }
  }
}

init();
