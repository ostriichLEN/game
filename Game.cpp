#include <iostream>
#include <vector>
#include <string>
#include <fstream>
#include <random>
#include <thread>
#include <chrono>
#include <algorithm>

using namespace std;

// ==========================================
// 通用工具模組
// ==========================================
namespace Utils {
    void clearScreen() {
        // 跨平台清空螢幕處理
#ifdef _WIN32
        system("cls");
#else
        system("clear");
#endif
    }

    void pauseScreen() {
#ifdef _WIN32
        system("pause");
#else
        cout << "Press Enter to continue...";
        cin.ignore(256, '\n');
        cin.get();
#endif
    }

    void sleepMilli(int ms) {
        this_thread::sleep_for(chrono::milliseconds(ms));
    }
}

// ==========================================
// 玩家資料管理類別
// ==========================================
class Player {
private:
    int money;
    const string fileName = "money.txt"; // 修正原先 mney.txt 的拼寫錯誤

public:
    Player() : money(0) {
        loadMoney();
    }

    void loadMoney() {
        ifstream in(fileName);
        if (in.is_open()) {
            in >> money;
        } else {
            money = 1000; // 預設啟動資金
        }
    }

    void saveMoney() const {
        ofstream out(fileName);
        if (out.is_open()) {
            out << money;
        }
    }

    int getMoney() const { return money; }
    void addMoney(int amount) { money += amount; saveMoney(); }
    void deductMoney(int amount) { money -= amount; saveMoney(); }
};

// ==========================================
// 打工系統模組
// ==========================================
class JobSystem {
public:
    static int startWashingCars() {
        int salary = 0;
        cout << "你來到洗車店打工，\n";
        cout << "洗車的步驟有三項 : 1.沖水(wash) 2.噴泡沫(foam) 3.擦乾(dry)\n";
        cout << "你的任務就是依序輸入wash、foam、dry\n";
        cout << "每洗完一輛車將得到 100 元，順序錯誤將扣 200 元。\n";
        cout << "輸入 'b' 結束打工。\n";
        Utils::pauseScreen();

        int carCount = 1;
        const vector<string> correctSteps = {"wash", "foam", "dry"};

        while (true) {
            cout << "第 " << carCount << " 台車來了!! 目前累積薪水: " << salary << " 元\n";
            bool success = true;

            for (int i = 0; i < 3; ++i) {
                string input;
                cin >> input;
                
                if (input == "b") {
                    return max(salary, 0);
                }

                if (input == correctSteps[i]) {
                    cout << "幹的好!\n";
                } else {
                    cout << "你因為犯錯被老闆扣了 200 元薪水 :(\n";
                    salary -= 200;
                    success = false;
                }
            }

            if (success) {
                salary += 100;
            }
            carCount++;
            Utils::clearScreen();
        }
    }
};

// ==========================================
// 骰寶遊戲核心類別
// ==========================================
class SicBoGame {
private:
    Player& player;
    vector<char> odd_even, big_small;
    vector<int> sum_history;
    vector<vector<int>> combination_history;
    
    // C++11 亂數生成器
    mt19937 rng;

    void recordHistory(const vector<int>& dices, int totalSum) {
        // 紀錄大小
        if (dices[0] == dices[1] && dices[1] == dices[2]) {
            big_small.push_back('X');
            odd_even.push_back('X');
        } else {
            big_small.push_back((totalSum >= 4 && totalSum <= 10) ? 'S' : 'B');
            odd_even.push_back((totalSum % 2 == 0) ? 'E' : 'O');
        }
        sum_history.push_back(totalSum);
        combination_history.push_back(dices);
    }

    void drawDice(int num) const {
        cout << "---------\n";
        switch (num) {
            case 1: cout << "|       |\n|   ●  |\n|       |\n"; break;
            case 2: cout << "|     ●|\n|       |\n| ●    |\n"; break;
            case 3: cout << "|     ●|\n|   ●  |\n| ●    |\n"; break;
            case 4: cout << "| ●  ●|\n|       |\n| ●  ●|\n"; break;
            case 5: cout << "| ●  ●|\n|   ●  |\n| ●  ●|\n"; break;
            case 6: cout << "| ●  ●|\n| ●  ●|\n| ●  ●|\n"; break;
        }
        cout << "---------\n";
        Utils::sleepMilli(500);
        Utils::clearScreen();
    }

    int displayMenuAndGetChoice() {
        cout << "【第一區 大、小、單、雙】(1-4)\n";
        cout << "【第二區 點數】(5-10)\n";
        cout << "【第三區 組合】(11-25)\n";
        cout << "【第四區 總和】(26-39)\n";
        cout << "【第五區 對子】(40-45)\n";
        cout << "【第六區 全圍】(46)\n";
        cout << "【第七區 圍骰】(47-52)\n";
        cout << "\n輸入 99 查看路紙圖 (RoadMap)\n";
        cout << "輸入 88 結算並離場\n";
        cout << "請選擇下注門號 : ";
        int choice;
        cin >> choice;
        return choice;
    }

    void showRoadMap() const {
        Utils::clearScreen();
        cout << "【單/雙】\n\t";
        for (char c : odd_even) cout << c << ' ';
        cout << "\n【大/小】\n\t";
        for (char c : big_small) cout << c << ' ';
        cout << "\n【總和】\n\t";
        for (int s : sum_history) cout << s << ' ';
        cout << "\n【組合】\n\t";
        for (const auto& comb : combination_history) {
            cout << comb[0] << comb[1] << comb[2] << ' ';
        }
        cout << "\n";
        Utils::pauseScreen();
    }

    // 賠率與勝負判定封裝
    void resolveBet(int betChoice, int betAmount, const vector<int>& dices, int totalSum) {
        bool win = false;
        int multiplier = 0;

        // 大小單雙邏輯 (1-4)
        if (betChoice >= 1 && betChoice <= 4) {
            if (betChoice == 1 && totalSum >= 11 && totalSum <= 17) win = true; // 大
            if (betChoice == 2 && totalSum >= 4 && totalSum <= 10) win = true;  // 小
            if (betChoice == 3 && totalSum % 2 != 0) win = true;                // 單
            if (betChoice == 4 && totalSum % 2 == 0) win = true;                // 雙
            multiplier = 1;
        }
        // 點數邏輯 (5-10)
        else if (betChoice >= 5 && betChoice <= 10) {
            int target = betChoice - 4;
            int count = count_if(dices.begin(), dices.end(), [target](int d){ return d == target; });
            if (count > 0) {
                win = true;
                multiplier = count; // 一賠一至一賠三
            }
        }
        // ... (省略部分龐大的 switch，可依據上述模式將剩餘的 11-52 重構進來，建立賠率查詢表)
        // 由於篇幅限制，這裡展示將高耦合解開的模式。
        else if (betChoice == 46) { // 全圍
            if (dices[0] == dices[1] && dices[1] == dices[2]) {
                win = true;
                multiplier = 24;
            }
        }

        if (win) {
            int winAmount = betAmount * multiplier;
            player.addMoney(winAmount);
            cout << "您獲勝! 贏得 " << winAmount << " 元\n";
        } else {
            player.deductMoney(betAmount);
            cout << "很遺憾! 您失敗了 共賠 " << betAmount << " 元\n";
        }
        Utils::pauseScreen();
    }

public:
    SicBoGame(Player& p) : player(p) {
        // 初始化亂數引擎
        random_device rd;
        rng.seed(rd());
    }

    void startLoop() {
        while (player.getMoney() > 0) {
            Utils::clearScreen();
            int choice = displayMenuAndGetChoice();

            if (choice == 88) break;
            if (choice == 99) {
                showRoadMap();
                continue;
            }
            if (choice < 1 || choice > 52) {
                cout << "無效的選項，請重新輸入。\n";
                Utils::pauseScreen();
                continue;
            }

            int betAmount;
            do {
                cout << "您目前的資產 : " << player.getMoney() << " 元\n";
                cout << "請輸入下注金額 : ";
                cin >> betAmount;
            } while (betAmount > player.getMoney() || betAmount <= 0);

            // 擲骰子
            uniform_int_distribution<int> dist(1, 6);
            vector<int> dices = {dist(rng), dist(rng), dist(rng)};
            int totalSum = dices[0] + dices[1] + dices[2];

            // 骰子動畫與展示
            for (int d : dices) drawDice(d);
            cout << "\n開出結果: " << dices[0] << ' ' << dices[1] << ' ' << dices[2] << " (總和: " << totalSum << ")\n";

            recordHistory(dices, totalSum);
            resolveBet(choice, betAmount, dices, totalSum);
        }

        gameOver();
    }

    void gameOver() {
        Utils::clearScreen();
        cout << "-------------------------------\n";
        cout << "|   G  A  M  E    O  V  E  R  |\n";
        cout << "-------------------------------\n\n";
        
        if (player.getMoney() <= 0) {
            cout << "您輸光了所有積蓄! 因此被保鑣趕出賭場!\n";
        } else {
            cout << "離場共帶走 " << player.getMoney() << " 元\n";
        }
        Utils::pauseScreen();
    }
};

// ==========================================
// 主程式入口
// ==========================================
int main() {
    cout << "骰寶遊戲\n\n";
    cout << "1. 進入賭博模式\n";
    cout << "2. 進入打工模式\n";
    cout << "請選擇: ";
    
    int mode;
    cin >> mode;

    Player player;

    if (mode == 2) {
        int salary = JobSystem::startWashingCars();
        cout << "打工結束，獲得薪水 " << salary << " 元\n";
        player.addMoney(salary);
        Utils::pauseScreen();
    }

    SicBoGame game(player);
    game.startLoop();

    return 0;
}