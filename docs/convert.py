import markdown
import pdfkit
import sys

# 读取 Markdown 文件
with open(r'C:\Users\16459\.openclaw\workspace\aclaw-projects\aclaw-desktop\docs\PRD.md', 'r', encoding='utf-8') as f:
    md_content = f.read()

# 转换为 HTML
html_content = markdown.markdown(md_content)

# 添加样式
html_full = f'''
<!DOCTYPE html>
<html>
<head>
    <meta charset="UTF-8">
    <style>
        body {{ font-family: "Microsoft YaHei", Arial, sans-serif; margin: 40px; line-height: 1.6; }}
        h1 {{ color: #333; border-bottom: 2px solid #06a; padding-bottom: 10px; }}
        h2 {{ color: #555; margin-top: 30px; }}
        h3 {{ color: #666; }}
        table {{ border-collapse: collapse; width: 100%; margin: 20px 0; }}
        th, td {{ border: 1px solid #ddd; padding: 12px; text-align: left; }}
        th {{ background-color: #f5f5f5; }}
        ul, ol {{ padding-left: 20px; }}
        code {{ background-color: #f4f4f4; padding: 2px 6px; border-radius: 3px; }}
        .checkbox {{ margin-right: 8px; }}
    </style>
</head>
<body>
{html_content}
</body>
</html>
'''

# 转换为 PDF
output_path = r'C:\Users\16459\.openclaw\workspace\aclaw-projects\aclaw-desktop\docs\PRD.pdf'

try:
    pdfkit.from_string(html_full, output_path)
    print(f"PDF 生成成功: {output_path}")
except Exception as e:
    print(f"错误: {e}")
