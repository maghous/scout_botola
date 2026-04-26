import os
import csv
import json

def merge_all_seasons():
    data_dir = r'c:\Users\Dell\Desktop\scout_botola\data'
    all_players = []
    
    # Mapping for root files (25-26)
    root_files = {
        'Attaquant_data.csv': 'Attacker',
        'Central_midfeilder_data.csv': 'Midfielder',
        'Defenders_data.csv': 'Defender',
        'GK_data.csv': 'GK'
    }
    
    # Mapping for season folders
    season_folders = {
        'SAISON_17_18': 'Botola Pro 17-18',
        'SAISON_18_19': 'Botola Pro 18-19',
        'SAISON_19_20': 'Botola Pro 19-20',
        'SAISON_20_21': 'Botola Pro 20-21',
        'SAISON_21_22': 'Botola Pro 21-22',
        'SAISON_22_23': 'Botola Pro 22-23',
        'SAISON_23_24': 'Botola Pro 23-24',
        'SAISON_24_25': 'Botola Pro 24-25',
    }

    def process_file(filepath, p_type, season_label):
        try:
            with open(filepath, mode='r', encoding='utf-8-sig') as f:
                reader = csv.DictReader(f)
                for row in reader:
                    # Clean up keys (some have newlines or spaces)
                    clean_row = {k.strip(): v for k, v in row.items() if k}
                    clean_row['_type'] = p_type
                    clean_row['League'] = season_label
                    # Ensure Player name is present
                    if clean_row.get('Player'):
                        all_players.append(clean_row)
        except Exception as e:
            print(f"Error processing {filepath}: {e}")

    # 1. Process root files (Saison 25-26)
    for filename, p_type in root_files.items():
        path = os.path.join(data_dir, filename)
        if os.path.exists(path):
            process_file(path, p_type, 'Botola Pro 25-26')

    # 2. Process season folders
    for folder, label in season_folders.items():
        folder_path = os.path.join(data_dir, folder)
        if not os.path.exists(folder_path):
            continue
            
        for root, dirs, files in os.walk(folder_path):
            for filename in files:
                if not filename.endswith('.csv'):
                    continue
                
                # Heuristic mapping for inconsistent filenames
                fn = filename.lower()
                p_type = None
                if 'striker' in fn or 'wingers' in fn or 'attaquant' in fn:
                    p_type = 'Attacker'
                elif 'midfild' in fn or 'milieu' in fn:
                    p_type = 'Midfielder'
                elif 'defen' in fn or 'diffen' in fn:
                    p_type = 'Defender'
                elif 'gk' in fn or 'gool' in fn or 'guard' in fn:
                    p_type = 'GK'
                
                if p_type:
                    process_file(os.path.join(root, filename), p_type, label)

    # Save to JSON
    output_path = os.path.join(data_dir, 'all_players.json')
    with open(output_path, 'w', encoding='utf-8') as f:
        json.dump(all_players, f, ensure_ascii=False)
    
    print(f"Succefully merged {len(all_players)} player records across all seasons.")

if __name__ == "__main__":
    merge_all_seasons()
