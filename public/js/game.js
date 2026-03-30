/**
 * Cute Animal Linking - 连连看游戏核心逻辑
 */

class LinkingGame {
  constructor() {
    // 动物表情数组
    this.animals = ['🐱', '🐶', '🐰', '🐻', '🐼', '🐨', '🐯', '🦁', '🐸', '🐵', '🐷', '🐮', '🐔', '🐧', '🐦', '🦆'];
    
    // 游戏配置
    this.config = {
      easy: { rows: 4, cols: 6, time: 180 },
      normal: { rows: 6, cols: 8, time: 180 },
      hard: { rows: 8, cols: 10, time: 180 }
    };
    
    // 当前难度
    this.currentLevel = 'easy';
    
    // 游戏状态
    this.board = [];
    this.rows = 0;
    this.cols = 0;
    this.selectedCard = null;
    this.score = 0;
    this.timeLeft = 0;
    this.totalPairs = 0;
    this.remainingPairs = 0;
    this.timer = null;
    this.isPlaying = false;
    this.hintPairs = [];
    
    // DOM 元素
    this.gameBoard = document.getElementById('gameBoard');
    this.scoreEl = document.getElementById('score');
    this.timeEl = document.getElementById('time');
    this.pairsEl = document.getElementById('pairs');
    this.timeProgress = document.getElementById('timeProgress');
    this.connectionSvg = document.getElementById('connectionSvg');
    this.gameOverModal = document.getElementById('gameOverModal');
    
    this.init();
  }

  init() {
    this.setupEventListeners();
    this.startGame();
  }

  // 初始化游戏
  startGame(level = this.currentLevel) {
    const config = this.config[level];
    this.currentLevel = level;
    this.rows = config.rows;
    this.cols = config.cols;
    this.timeLeft = config.time;
    this.totalPairs = (this.rows * this.cols) / 2;
    this.remainingPairs = this.totalPairs;
    this.score = 0;
    this.selectedCard = null;
    this.isPlaying = true;
    this.hintPairs = [];
    
    this.generateBoard();
    this.render();
    this.startTimer();
    this.updateUI();
  }

  // 生成棋盘
  generateBoard() {
    // 计算需要的动物种类数量
    const totalCards = this.rows * this.cols;
    const pairsNeeded = totalCards / 2;
    const animalTypes = Math.min(pairsNeeded, this.animals.length);
    
    // 创建成对的动物
    let cards = [];
    for (let i = 0; i < pairsNeeded; i++) {
      const animal = this.animals[i % animalTypes];
      cards.push(animal, animal);
    }
    
    // 洗牌
    this.shuffleArray(cards);
    
    // 创建二维数组
    this.board = [];
    for (let r = 0; r < this.rows; r++) {
      this.board[r] = [];
      for (let c = 0; c < this.cols; c++) {
        const index = r * this.cols + c;
        this.board[r][c] = {
          animal: cards[index],
          row: r,
          col: c,
          removed: false
        };
      }
    }
  }

  // 洗牌数组
  shuffleArray(array) {
    for (let i = array.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [array[i], array[j]] = [array[j], array[i]];
    }
    return array;
  }

  // 渲染棋盘
  render() {
    this.gameBoard.innerHTML = '';
    this.gameBoard.style.gridTemplateColumns = `repeat(${this.cols}, 1fr)`;
    
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        const card = this.board[r][c];
        const cardEl = document.createElement('div');
        cardEl.className = 'game-card';
        cardEl.dataset.row = r;
        cardEl.dataset.col = c;
        
        if (card.removed) {
          cardEl.classList.add('disabled');
        } else {
          cardEl.textContent = card.animal;
          cardEl.addEventListener('click', () => this.handleCardClick(r, c));
        }
        
        this.gameBoard.appendChild(cardEl);
      }
    }
  }

  // 处理卡片点击
  handleCardClick(row, col) {
    if (!this.isPlaying) return;
    
    const card = this.board[row][col];
    if (card.removed) return;
    
    // 清除提示
    this.clearHint();
    
    // 如果没有选中的卡片
    if (!this.selectedCard) {
      this.selectedCard = { row, col };
      this.updateCardSelection(row, col, true);
      return;
    }
    
    // 如果点击的是同一张卡片，取消选择
    if (this.selectedCard.row === row && this.selectedCard.col === col) {
      this.updateCardSelection(row, col, false);
      this.selectedCard = null;
      return;
    }
    
    // 检查是否匹配
    const selectedCardData = this.board[this.selectedCard.row][this.selectedCard.col];
    
    if (selectedCardData.animal === card.animal) {
      // 检查是否有有效路径
      const path = this.findPath(this.selectedCard.row, this.selectedCard.col, row, col);
      
      if (path) {
        // 匹配成功
        this.handleMatch(this.selectedCard.row, this.selectedCard.col, row, col, path);
      } else {
        // 路径无效，选择新卡片
        this.updateCardSelection(this.selectedCard.row, this.selectedCard.col, false);
        this.selectedCard = { row, col };
        this.updateCardSelection(row, col, true);
      }
    } else {
      // 不匹配，选择新卡片
      this.updateCardSelection(this.selectedCard.row, this.selectedCard.col, false);
      this.selectedCard = { row, col };
      this.updateCardSelection(row, col, true);
    }
  }

  // 更新卡片选中状态
  updateCardSelection(row, col, selected) {
    const cardEl = this.getCardElement(row, col);
    if (cardEl) {
      cardEl.classList.toggle('selected', selected);
    }
  }

  // 获取卡片元素
  getCardElement(row, col) {
    return this.gameBoard.querySelector(`[data-row="${row}"][data-col="${col}"]`);
  }

  // 路径检测 - 核心算法
  findPath(r1, c1, r2, c2) {
    // 1. 直接连接（0次转弯）
    if (this.canConnectDirect(r1, c1, r2, c2)) {
      return [{ row: r1, col: c1 }, { row: r2, col: c2 }];
    }
    
    // 2. 一次转弯
    const oneTurn = this.canConnectOneTurn(r1, c1, r2, c2);
    if (oneTurn) {
      return [{ row: r1, col: c1 }, oneTurn, { row: r2, col: c2 }];
    }
    
    // 3. 两次转弯
    const twoTurn = this.canConnectTwoTurn(r1, c1, r2, c2);
    if (twoTurn) {
      return [{ row: r1, col: c1 }, ...twoTurn, { row: r2, col: c2 }];
    }
    
    return null;
  }

  // 检查是否可以直接连接
  canConnectDirect(r1, c1, r2, c2) {
    // 同一行
    if (r1 === r2) {
      const minC = Math.min(c1, c2);
      const maxC = Math.max(c1, c2);
      for (let c = minC + 1; c < maxC; c++) {
        if (!this.board[r1][c].removed) return false;
      }
      return true;
    }
    
    // 同一列
    if (c1 === c2) {
      const minR = Math.min(r1, r2);
      const maxR = Math.max(r1, r2);
      for (let r = minR + 1; r < maxR; r++) {
        if (!this.board[r][c1].removed) return false;
      }
      return true;
    }
    
    return false;
  }

  // 检查一次转弯连接
  canConnectOneTurn(r1, c1, r2, c2) {
    // 尝试两个转弯点
    // 转弯点1: (r1, c2)
    if (this.board[r1][c2].removed && 
        this.canConnectDirect(r1, c1, r1, c2) && 
        this.canConnectDirect(r1, c2, r2, c2)) {
      return { row: r1, col: c2 };
    }
    
    // 转弯点2: (r2, c1)
    if (this.board[r2][c1].removed && 
        this.canConnectDirect(r1, c1, r2, c1) && 
        this.canConnectDirect(r2, c1, r2, c2)) {
      return { row: r2, col: c1 };
    }
    
    return null;
  }

  // 检查两次转弯连接
  canConnectTwoTurn(r1, c1, r2, c2) {
    // 扫描起点所在行和列的所有空单元格
    // 检查从这些点出发能否一次转弯到达终点
    
    // 扫描行 r1
    for (let c = -1; c <= this.cols; c++) {
      if (c === c1) continue;
      
      // 检查当前点是否可通行（边界或空单元格）
      if (c >= 0 && c < this.cols && !this.board[r1][c].removed) continue;
      
      if (this.canConnectDirect(r1, c1, r1, c)) {
        const turnPoint = this.canConnectOneTurn(r1, c, r2, c2);
        if (turnPoint) {
          return [{ row: r1, col: c }, turnPoint];
        }
      }
    }
    
    // 扫描列 c1
    for (let r = -1; r <= this.rows; r++) {
      if (r === r1) continue;
      
      if (r >= 0 && r < this.rows && !this.board[r][c1].removed) continue;
      
      if (this.canConnectDirect(r1, c1, r, c1)) {
        const turnPoint = this.canConnectOneTurn(r, c1, r2, c2);
        if (turnPoint) {
          return [{ row: r, col: c1 }, turnPoint];
        }
      }
    }
    
    return null;
  }

  // 处理匹配成功
  handleMatch(r1, c1, r2, c2, path) {
    // 绘制连接线
    this.drawConnectionLine(path);
    
    // 标记为已消除
    this.board[r1][c1].removed = true;
    this.board[r2][c2].removed = true;
    
    // 更新选中状态
    this.updateCardSelection(r1, c1, false);
    this.updateCardSelection(r2, c2, false);
    
    // 添加匹配动画
    const cardEl1 = this.getCardElement(r1, c1);
    const cardEl2 = this.getCardElement(r2, c2);
    cardEl1.classList.add('matched');
    cardEl2.classList.add('matched');
    
    // 更新分数
    this.score += 100;
    this.remainingPairs--;
    
    // 清除选中状态
    this.selectedCard = null;
    
    // 更新UI
    this.updateUI();
    
    // 延迟清除连接线和更新棋盘
    setTimeout(() => {
      cardEl1.classList.add('disabled');
      cardEl2.classList.add('disabled');
      this.clearConnectionLine();
      this.checkWin();
    }, 400);
  }

  // 绘制连接线
  drawConnectionLine(path) {
    const svg = this.connectionSvg;
    svg.innerHTML = '';
    
    if (path.length < 2) return;
    
    const points = path.map(p => this.getCardCenter(p.row, p.col));
    
    let d = `M ${points[0].x} ${points[0].y}`;
    for (let i = 1; i < points.length; i++) {
      d += ` L ${points[i].x} ${points[i].y}`;
    }
    
    const pathEl = document.createElementNS('http://www.w3.org/2000/svg', 'path');
    pathEl.setAttribute('d', d);
    pathEl.classList.add('connection-line');
    svg.appendChild(pathEl);
  }

  // 获取卡片中心坐标
  getCardCenter(row, col) {
    const cardEl = this.getCardElement(row, col);
    if (!cardEl) {
      // 如果卡片已消除，返回边界外的坐标
      const boardRect = this.gameBoard.getBoundingClientRect();
      const cardSize = boardRect.width / this.cols;
      return {
        x: col * cardSize + cardSize / 2,
        y: row * cardSize + cardSize / 2
      };
    }
    
    const rect = cardEl.getBoundingClientRect();
    const boardRect = this.gameBoard.getBoundingClientRect();
    
    return {
      x: rect.left - boardRect.left + rect.width / 2,
      y: rect.top - boardRect.top + rect.height / 2
    };
  }

  // 清除连接线
  clearConnectionLine() {
    this.connectionSvg.innerHTML = '';
  }

  // 检查胜利
  checkWin() {
    if (this.remainingPairs === 0) {
      this.gameOver(true);
    }
  }

  // 开始计时器
  startTimer() {
    if (this.timer) clearInterval(this.timer);
    
    this.timer = setInterval(() => {
      if (!this.isPlaying) return;
      
      this.timeLeft--;
      this.updateUI();
      
      if (this.timeLeft <= 0) {
        this.gameOver(false);
      }
    }, 1000);
  }

  // 停止计时器
  stopTimer() {
    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }
  }

  // 游戏结束
  gameOver(isWin) {
    this.isPlaying = false;
    this.stopTimer();
    
    const modal = document.getElementById('gameOverModal');
    const modalIcon = document.getElementById('modalIcon');
    const modalTitle = document.getElementById('modalTitle');
    const finalScore = document.getElementById('finalScore');
    const finalTime = document.getElementById('finalTime');
    const remainTime = document.getElementById('remainTime');
    const modalStars = document.getElementById('modalStars');
    
    const totalTime = this.config[this.currentLevel].time;
    const usedTime = totalTime - this.timeLeft;
    
    if (isWin) {
      // 胜利奖励分
      this.score += this.timeLeft * 10;
      modalIcon.textContent = '🎉';
      modalTitle.textContent = '恭喜过关!';
    } else {
      modalIcon.textContent = '😢';
      modalTitle.textContent = '时间到!';
    }
    
    finalScore.textContent = this.score;
    finalTime.textContent = usedTime + '秒';
    remainTime.textContent = isWin ? this.timeLeft + '秒' : '0秒';
    
    // 星星评级
    const stars = modalStars.querySelectorAll('span');
    let starCount = 0;
    
    if (isWin) {
      const timeRatio = this.timeLeft / totalTime;
      if (timeRatio > 0.5) starCount = 3;
      else if (timeRatio > 0.25) starCount = 2;
      else starCount = 1;
    }
    
    stars.forEach((star, i) => {
      setTimeout(() => {
        star.classList.toggle('active', i < starCount);
      }, i * 200);
    });
    
    modal.classList.add('show');
  }

  // 更新UI
  updateUI() {
    this.scoreEl.textContent = this.score;
    this.timeEl.textContent = this.timeLeft;
    this.pairsEl.textContent = this.remainingPairs;
    
    const totalTime = this.config[this.currentLevel].time;
    const progress = (this.timeLeft / totalTime) * 100;
    this.timeProgress.style.width = progress + '%';
  }

  // 提示功能
  showHint() {
    if (!this.isPlaying) return;
    
    this.clearHint();
    this.findHintPairs();
    
    if (this.hintPairs.length > 0) {
      const [r1, c1, r2, c2] = this.hintPairs[0];
      const cardEl1 = this.getCardElement(r1, c1);
      const cardEl2 = this.getCardElement(r2, c2);
      cardEl1.classList.add('hint');
      cardEl2.classList.add('hint');
      this.score = Math.max(0, this.score - 50);
      this.updateUI();
    }
  }

  // 查找可配对的提示
  findHintPairs() {
    this.hintPairs = [];
    
    const availableCards = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.board[r][c].removed) {
          availableCards.push({ row: r, col: c, animal: this.board[r][c].animal });
        }
      }
    }
    
    for (let i = 0; i < availableCards.length; i++) {
      for (let j = i + 1; j < availableCards.length; j++) {
        const card1 = availableCards[i];
        const card2 = availableCards[j];
        
        if (card1.animal === card2.animal) {
          if (this.findPath(card1.row, card1.col, card2.row, card2.col)) {
            this.hintPairs = [card1.row, card1.col, card2.row, card2.col];
            return;
          }
        }
      }
    }
  }

  // 清除提示
  clearHint() {
    const hinted = this.gameBoard.querySelectorAll('.hint');
    hinted.forEach(el => el.classList.remove('hint'));
  }

  // 洗牌功能
  shuffleBoard() {
    if (!this.isPlaying) return;
    
    // 收集当前未消除的卡片
    const availableCards = [];
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.board[r][c].removed) {
          availableCards.push(this.board[r][c].animal);
        }
      }
    }
    
    // 洗牌
    this.shuffleArray(availableCards);
    
    // 重新分配
    let index = 0;
    for (let r = 0; r < this.rows; r++) {
      for (let c = 0; c < this.cols; c++) {
        if (!this.board[r][c].removed) {
          this.board[r][c].animal = availableCards[index++];
        }
      }
    }
    
    // 清除选中状态
    if (this.selectedCard) {
      this.updateCardSelection(this.selectedCard.row, this.selectedCard.col, false);
      this.selectedCard = null;
    }
    
    // 扣分
    this.score = Math.max(0, this.score - 30);
    this.updateUI();
    this.render();
  }

  // 重新开始
  restart() {
    // 关闭弹窗
    this.gameOverModal.classList.remove('show');
    
    // 重置游戏
    this.stopTimer();
    this.startGame(this.currentLevel);
  }

  // 设置事件监听
  setupEventListeners() {
    // 重新开始按钮
    document.getElementById('restartBtn').addEventListener('click', () => this.restart());
    
    // 提示按钮
    document.getElementById('hintBtn').addEventListener('click', () => this.showHint());
    
    // 洗牌按钮
    document.getElementById('shuffleBtn').addEventListener('click', () => this.shuffleBoard());
    
    // 再玩一次
    document.getElementById('playAgainBtn').addEventListener('click', () => this.restart());
    
    // 难度选择
    document.querySelectorAll('.diff-btn').forEach(btn => {
      btn.addEventListener('click', (e) => {
        const level = e.target.dataset.level;
        
        // 更新按钮状态
        document.querySelectorAll('.diff-btn').forEach(b => b.classList.remove('active'));
        e.target.classList.add('active');
        
        // 关闭弹窗并开始新游戏
        this.gameOverModal.classList.remove('show');
        this.stopTimer();
        this.startGame(level);
      });
    });
  }
}

// 启动游戏
window.addEventListener('DOMContentLoaded', () => {
  window.game = new LinkingGame();
});
