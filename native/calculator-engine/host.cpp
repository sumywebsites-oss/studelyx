#include <windows.h>

#include <cctype>
#include <iostream>
#include <memory>
#include <stdexcept>
#include <string>
#include <string_view>
#include <utility>
#include <vector>

#include "CalculatorManager.h"
#include "CalculatorResource.h"
#include "Command.h"

using CalculationManager::CalculatorManager;
using CalculationManager::Command;

namespace
{
    std::wstring Utf8ToWide(const std::string& value)
    {
        if (value.empty()) return {};
        const auto count = MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, value.data(), static_cast<int>(value.size()), nullptr, 0);
        if (count <= 0) throw std::runtime_error("invalid-utf8");
        std::wstring result(static_cast<size_t>(count), L'\0');
        MultiByteToWideChar(CP_UTF8, MB_ERR_INVALID_CHARS, value.data(), static_cast<int>(value.size()), result.data(), count);
        return result;
    }

    std::string WideToUtf8(const std::wstring& value)
    {
        if (value.empty()) return {};
        const auto count = WideCharToMultiByte(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), nullptr, 0, nullptr, nullptr);
        std::string result(static_cast<size_t>(count), '\0');
        WideCharToMultiByte(CP_UTF8, 0, value.data(), static_cast<int>(value.size()), result.data(), count, nullptr, nullptr);
        return result;
    }

    std::string JsonEscape(const std::string& value)
    {
        std::string result;
        result.reserve(value.size() + 8);
        for (const unsigned char character : value)
        {
            switch (character)
            {
            case '"': result += "\\\""; break;
            case '\\': result += "\\\\"; break;
            case '\b': result += "\\b"; break;
            case '\f': result += "\\f"; break;
            case '\n': result += "\\n"; break;
            case '\r': result += "\\r"; break;
            case '\t': result += "\\t"; break;
            default:
                if (character < 0x20)
                {
                    constexpr char hex[] = "0123456789abcdef";
                    result += "\\u00";
                    result.push_back(hex[character >> 4]);
                    result.push_back(hex[character & 0x0f]);
                }
                else result.push_back(static_cast<char>(character));
            }
        }
        return result;
    }

    int HexDigit(char value)
    {
        if (value >= '0' && value <= '9') return value - '0';
        if (value >= 'a' && value <= 'f') return value - 'a' + 10;
        if (value >= 'A' && value <= 'F') return value - 'A' + 10;
        return -1;
    }

    void AppendUtf8CodePoint(std::string& output, unsigned int value)
    {
        if (value <= 0x7f) output.push_back(static_cast<char>(value));
        else if (value <= 0x7ff)
        {
            output.push_back(static_cast<char>(0xc0 | (value >> 6)));
            output.push_back(static_cast<char>(0x80 | (value & 0x3f)));
        }
        else
        {
            output.push_back(static_cast<char>(0xe0 | (value >> 12)));
            output.push_back(static_cast<char>(0x80 | ((value >> 6) & 0x3f)));
            output.push_back(static_cast<char>(0x80 | (value & 0x3f)));
        }
    }

    std::string JsonString(const std::string& json, std::string_view key)
    {
        const std::string marker = "\"" + std::string(key) + "\"";
        auto position = json.find(marker);
        if (position == std::string::npos) return {};
        position = json.find(':', position + marker.size());
        if (position == std::string::npos) return {};
        position = json.find('"', position + 1);
        if (position == std::string::npos) return {};

        std::string result;
        for (++position; position < json.size(); ++position)
        {
            const char character = json[position];
            if (character == '"') return result;
            if (character != '\\')
            {
                result.push_back(character);
                continue;
            }
            if (++position >= json.size()) break;
            switch (json[position])
            {
            case '"': result.push_back('"'); break;
            case '\\': result.push_back('\\'); break;
            case '/': result.push_back('/'); break;
            case 'b': result.push_back('\b'); break;
            case 'f': result.push_back('\f'); break;
            case 'n': result.push_back('\n'); break;
            case 'r': result.push_back('\r'); break;
            case 't': result.push_back('\t'); break;
            case 'u':
            {
                if (position + 4 >= json.size()) throw std::runtime_error("invalid-json-escape");
                unsigned int codePoint = 0;
                for (int index = 0; index < 4; ++index)
                {
                    const auto digit = HexDigit(json[++position]);
                    if (digit < 0) throw std::runtime_error("invalid-json-escape");
                    codePoint = codePoint * 16 + static_cast<unsigned int>(digit);
                }
                AppendUtf8CodePoint(result, codePoint);
                break;
            }
            default: throw std::runtime_error("invalid-json-escape");
            }
        }
        throw std::runtime_error("unterminated-json-string");
    }

    class ResourceProvider final : public CalculationManager::IResourceProvider
    {
    public:
        std::wstring GetCEngineString(std::wstring_view id) override
        {
            if (id == L"sDecimal") return L".";
            if (id == L"sThousand") return L",";
            if (id == L"sGrouping") return L"3;0";
            if (id == L"4") return L".";
            if (id == L"5") return L"";
            if (id == L"11") return L"÷";
            if (id == L"12") return L"×";
            if (id == L"13") return L"+";
            if (id == L"14") return L"−";
            if (id == L"17") return L"^";
            if (id == L"40") return L"π";
            if (id == L"41") return L"=";
            if (!id.empty() && id.size() <= 3)
            {
                try
                {
                    const int numericId = std::stoi(std::wstring(id));
                    if (numericId >= 50 && numericId <= 59) return std::to_wstring(numericId - 50);
                    if (numericId >= 99) return L"Calculation error";
                }
                catch (...) {}
            }
            return std::wstring(id);
        }
    };

    class Display final : public ICalcDisplay
    {
    public:
        std::wstring primary = L"0";
        bool error = false;

        void SetPrimaryDisplay(const std::wstring& text, bool isError) override { primary = text; error = isError; }
        void SetIsInError(bool isInError) override { error = isInError; }
        void SetExpressionDisplay(
            std::shared_ptr<std::vector<std::pair<std::wstring, int>>> const&,
            std::shared_ptr<std::vector<std::shared_ptr<IExpressionCommand>>> const&) override {}
        void SetParenthesisNumber(unsigned int) override {}
        void OnNoRightParenAdded() override {}
        void MaxDigitsReached() override { error = true; }
        void BinaryOperatorReceived() override {}
        void OnHistoryItemAdded(unsigned int) override {}
        void SetMemorizedNumbers(const std::vector<std::wstring>&) override {}
        void MemoryItemChanged(unsigned int) override {}
        void InputChanged() override {}
    };

    enum class NodeType { Number, Constant, Unary, Binary, Function };

    struct Node
    {
        NodeType type{};
        std::wstring value;
        std::unique_ptr<Node> left;
        std::unique_ptr<Node> right;
    };

    class Parser
    {
    public:
        explicit Parser(std::wstring expression) : m_expression(std::move(expression)) {}

        std::unique_ptr<Node> Parse()
        {
            auto result = ParseExpression();
            SkipSpaces();
            if (m_position != m_expression.size()) throw std::runtime_error("unsupported-expression");
            return result;
        }

    private:
        std::wstring m_expression;
        size_t m_position = 0;

        void SkipSpaces()
        {
            while (m_position < m_expression.size() && iswspace(m_expression[m_position])) ++m_position;
        }

        bool Consume(wchar_t expected)
        {
            SkipSpaces();
            if (m_position < m_expression.size() && m_expression[m_position] == expected)
            {
                ++m_position;
                return true;
            }
            return false;
        }

        std::unique_ptr<Node> ParseExpression()
        {
            auto node = ParseTerm();
            while (true)
            {
                SkipSpaces();
                if (m_position >= m_expression.size() || (m_expression[m_position] != L'+' && m_expression[m_position] != L'-')) break;
                const wchar_t operation = m_expression[m_position++];
                node = MakeBinary(operation, std::move(node), ParseTerm());
            }
            return node;
        }

        std::unique_ptr<Node> ParseTerm()
        {
            auto node = ParsePower();
            while (true)
            {
                SkipSpaces();
                if (m_position >= m_expression.size()) break;
                wchar_t operation = m_expression[m_position];
                if (operation == L'×') operation = L'*';
                if (operation == L'÷') operation = L'/';
                if (operation != L'*' && operation != L'/') break;
                ++m_position;
                node = MakeBinary(operation, std::move(node), ParsePower());
            }
            return node;
        }

        std::unique_ptr<Node> ParsePower()
        {
            auto node = ParseUnary();
            if (Consume(L'^')) node = MakeBinary(L'^', std::move(node), ParsePower());
            return node;
        }

        std::unique_ptr<Node> ParseUnary()
        {
            if (Consume(L'+')) return ParseUnary();
            if (Consume(L'-'))
            {
                auto node = std::make_unique<Node>();
                node->type = NodeType::Unary;
                node->value = L"-";
                node->left = ParseUnary();
                return node;
            }
            return ParsePrimary();
        }

        std::unique_ptr<Node> ParsePrimary()
        {
            SkipSpaces();
            if (Consume(L'('))
            {
                auto node = ParseExpression();
                if (!Consume(L')')) throw std::runtime_error("missing-parenthesis");
                return node;
            }
            if (m_position >= m_expression.size()) throw std::runtime_error("missing-value");

            if (iswdigit(m_expression[m_position]) || m_expression[m_position] == L'.' || m_expression[m_position] == L',')
            {
                const size_t start = m_position;
                bool decimal = false;
                while (m_position < m_expression.size())
                {
                    const wchar_t current = m_expression[m_position];
                    if (iswdigit(current)) { ++m_position; continue; }
                    if ((current == L'.' || current == L',') && !decimal) { decimal = true; ++m_position; continue; }
                    break;
                }
                auto node = std::make_unique<Node>();
                node->type = NodeType::Number;
                node->value = m_expression.substr(start, m_position - start);
                for (auto& character : node->value) if (character == L',') character = L'.';
                return node;
            }

            if (iswalpha(m_expression[m_position]) || m_expression[m_position] == L'π')
            {
                const size_t start = m_position;
                if (m_expression[m_position] == L'π') ++m_position;
                else while (m_position < m_expression.size() && iswalpha(m_expression[m_position])) ++m_position;
                std::wstring name = m_expression.substr(start, m_position - start);
                for (auto& character : name) character = static_cast<wchar_t>(towlower(character));
                if (name == L"pi" || name == L"π" || name == L"e")
                {
                    auto node = std::make_unique<Node>();
                    node->type = NodeType::Constant;
                    node->value = name;
                    return node;
                }
                if (!Consume(L'(')) throw std::runtime_error("function-parenthesis-required");
                auto node = std::make_unique<Node>();
                node->type = NodeType::Function;
                node->value = name;
                node->left = ParseExpression();
                if (!Consume(L')')) throw std::runtime_error("missing-parenthesis");
                return node;
            }
            throw std::runtime_error("unsupported-expression");
        }

        static std::unique_ptr<Node> MakeBinary(wchar_t operation, std::unique_ptr<Node> left, std::unique_ptr<Node> right)
        {
            auto node = std::make_unique<Node>();
            node->type = NodeType::Binary;
            node->value.assign(1, operation);
            node->left = std::move(left);
            node->right = std::move(right);
            return node;
        }
    };

    Command DigitCommand(wchar_t digit)
    {
        return static_cast<Command>(static_cast<int>(Command::Command0) + (digit - L'0'));
    }

    Command BinaryCommand(wchar_t operation)
    {
        switch (operation)
        {
        case L'+': return Command::CommandADD;
        case L'-': return Command::CommandSUB;
        case L'*': return Command::CommandMUL;
        case L'/': return Command::CommandDIV;
        case L'^': return Command::CommandPWR;
        default: throw std::runtime_error("unsupported-operator");
        }
    }

    Command FunctionCommand(const std::wstring& function)
    {
        if (function == L"sqrt") return Command::CommandSQRT;
        if (function == L"abs") return Command::CommandAbs;
        if (function == L"sin") return Command::CommandSIN;
        if (function == L"cos") return Command::CommandCOS;
        if (function == L"tan") return Command::CommandTAN;
        if (function == L"asin") return Command::CommandASIN;
        if (function == L"acos") return Command::CommandACOS;
        if (function == L"atan") return Command::CommandATAN;
        if (function == L"log") return Command::CommandLOG;
        if (function == L"ln") return Command::CommandLN;
        if (function == L"exp") return Command::CommandPOWE;
        if (function == L"floor") return Command::CommandFloor;
        if (function == L"ceil") return Command::CommandCeil;
        throw std::runtime_error("unsupported-function");
    }

    void EmitNode(const Node& node, CalculatorManager& calculator)
    {
        switch (node.type)
        {
        case NodeType::Number:
            for (const wchar_t character : node.value)
            {
                if (iswdigit(character)) calculator.SendCommand(DigitCommand(character));
                else if (character == L'.') calculator.SendCommand(Command::CommandPNT);
            }
            return;
        case NodeType::Constant:
            calculator.SendCommand(node.value == L"e" ? Command::CommandEuler : Command::CommandPI);
            return;
        case NodeType::Unary:
            EmitNode(*node.left, calculator);
            calculator.SendCommand(Command::CommandSIGN);
            return;
        case NodeType::Function:
            EmitNode(*node.left, calculator);
            calculator.SendCommand(FunctionCommand(node.value));
            return;
        case NodeType::Binary:
            calculator.SendCommand(Command::CommandOPENP);
            EmitNode(*node.left, calculator);
            calculator.SendCommand(BinaryCommand(node.value.front()));
            EmitNode(*node.right, calculator);
            calculator.SendCommand(Command::CommandCLOSEP);
            return;
        }
    }

    std::wstring Evaluate(const std::wstring& expression, const std::string& mode, bool& isError)
    {
        ResourceProvider resources;
        Display display;
        CalculatorManager calculator(&display, &resources);
        if (mode == "programmer") calculator.SetProgrammerMode();
        else calculator.SetScientificMode();
        calculator.SendCommand(Command::CommandDEG);
        auto tree = Parser(expression).Parse();
        EmitNode(*tree, calculator);
        calculator.SendCommand(Command::CommandEQU);
        isError = display.error;
        return display.primary;
    }
}

int main(int argc, char** argv)
{
    SetConsoleOutputCP(CP_UTF8);
    SetConsoleCP(CP_UTF8);
    if (argc < 2 || std::string_view(argv[1]) != "--stdio")
    {
        std::cerr << "StudyFlow CalculatorEngine sidecar expects --stdio.\n";
        return 2;
    }

    std::string request;
    if (!std::getline(std::cin, request)) return 2;
    try
    {
        const auto action = JsonString(request, "action");
        const auto expressionUtf8 = JsonString(request, "expression");
        const auto mode = JsonString(request, "mode");
        if (action != "evaluate") throw std::runtime_error("unsupported-action");
        bool isError = false;
        const auto result = Evaluate(Utf8ToWide(expressionUtf8), mode, isError);
        if (isError)
        {
            std::cout << "{\"ok\":false,\"error\":\"calculation-error\"}\n";
            return 0;
        }
        std::cout << "{\"ok\":true,\"result\":\"" << JsonEscape(WideToUtf8(result))
                  << "\",\"expression\":\"" << JsonEscape(expressionUtf8)
                  << "\",\"engine\":\"Microsoft CalculatorEngine\"}\n";
        return 0;
    }
    catch (const std::exception& error)
    {
        std::cout << "{\"ok\":false,\"error\":\"" << JsonEscape(error.what()) << "\"}\n";
        return 0;
    }
}
