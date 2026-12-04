using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.SceneManagement;

public static class PlatformerSetup
{
    const string Root = "Assets/PlatformerGenerated";

    [MenuItem("Tools/Platformer/Generate demo")]
    public static void Generate()
    {
        if (AssetDatabase.IsValidFolder(Root) && !EditorUtility.DisplayDialog("Regenerate demo?", "This overwrites the generated scene and prefabs in " + Root + ".", "Generate", "Cancel")) return;
        EnsureFolder(Root);
        EnsureFolder(Root + "/Prefabs");
        var scene = EditorSceneManager.NewScene(NewSceneSetup.EmptyScene, NewSceneMode.Single);

        // A generated white sprite allows all visuals to remain self-contained.
        var texture = new Texture2D(1, 1);
        texture.SetPixel(0, 0, Color.white);
        texture.Apply();
        System.IO.File.WriteAllBytes(Root + "/White.png", texture.EncodeToPNG());
        Object.DestroyImmediate(texture);
        AssetDatabase.ImportAsset(Root + "/White.png", ImportAssetOptions.ForceUpdate);
        var importer = (TextureImporter)AssetImporter.GetAtPath(Root + "/White.png");
        importer.textureType = TextureImporterType.Sprite;
        // The texture is one pixel wide; make that pixel one world unit so
        // sprites match the unit-sized colliders and platform transforms.
        importer.spritePixelsPerUnit = 1f;
        importer.filterMode = FilterMode.Point;
        importer.SaveAndReimport();
        var sprite = AssetDatabase.LoadAssetAtPath<Sprite>(Root + "/White.png");

        var forestBackground = ImportArt("Assets/Art/forest_background.png");
        var forestPlatform = ImportArt("Assets/Art/forest_platform.png");
        var forestForeground = ImportArt("Assets/Art/forest_foreground.png");

        var player = MakeRect("Player", sprite, new Color(.22f, .65f, 1f), new Vector2(0, 0), new Vector2(.8f, 1f));
        player.AddComponent<BoxCollider2D>();
        var rb = player.AddComponent<Rigidbody2D>();
        rb.freezeRotation = true;
        rb.gravityScale = 3f;
        var controller = player.AddComponent<PlayerController>();
        controller.groundLayers = 1 << 0;
        PrefabUtility.SaveAsPrefabAsset(player, Root + "/Prefabs/Player.prefab");

        var ground = new GameObject("Platform");
        var platformVisual = new GameObject("Visual");
        platformVisual.transform.SetParent(ground.transform, false);
        var platformRenderer = platformVisual.AddComponent<SpriteRenderer>();
        platformRenderer.sprite = forestPlatform;
        platformVisual.transform.localScale = new Vector3(1f / forestPlatform.bounds.size.x, 1f / forestPlatform.bounds.size.y, 1f);
        ground.AddComponent<BoxCollider2D>();
        var groundPrefab = PrefabUtility.SaveAsPrefabAsset(ground, Root + "/Prefabs/Platform.prefab");
        Object.DestroyImmediate(ground);
        PlacePlatform(groundPrefab, new Vector2(0, -1.5f), new Vector2(9, 1));
        PlacePlatform(groundPrefab, new Vector2(7, -0.5f), new Vector2(3, 1));
        PlacePlatform(groundPrefab, new Vector2(11, 0.5f), new Vector2(3, 1));
        PlacePlatform(groundPrefab, new Vector2(15, 1.5f), new Vector2(3, 1));
        PlacePlatform(groundPrefab, new Vector2(20, 1), new Vector2(5, 1));

        var goal = MakeRect("Goal", sprite, new Color(1f, .8f, .15f), new Vector2(21, 2.5f), new Vector2(.8f, 2f));
        goal.tag = "Finish";
        goal.AddComponent<BoxCollider2D>().isTrigger = true;
        PrefabUtility.SaveAsPrefabAsset(goal, Root + "/Prefabs/Goal.prefab");

        var cameraObject = new GameObject("Main Camera");
        cameraObject.tag = "MainCamera";
        var camera = cameraObject.AddComponent<Camera>();
        camera.orthographic = true;
        camera.orthographicSize = 5f;
        camera.backgroundColor = new Color(.12f, .16f, .24f);
        camera.clearFlags = CameraClearFlags.SolidColor;
        cameraObject.AddComponent<AudioListener>();
        cameraObject.AddComponent<CameraFollow>().target = player.transform;
        cameraObject.transform.position = new Vector3(0, 1.5f, -10);

        // Large layers move at different speeds, with enough overscan for the demo level.
        CreateParallaxLayer("Distant forest", forestBackground, cameraObject.transform, -10, 45f, 17f, 0.08f);
        CreateParallaxLayer("Near forest", forestForeground, cameraObject.transform, -9, 40f, 17f, 0.3f);

        EditorSceneManager.SaveScene(scene, Root + "/Demo.unity");
        EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(Root + "/Demo.unity", true) };
        AssetDatabase.SaveAssets();
        Debug.Log("Platformer demo created at " + Root + "/Demo.unity");
    }

    static void CreateParallaxLayer(string name, Sprite sprite, Transform cameraTarget, int order, float width, float height, float depth)
    {
        var layer = new GameObject(name);
        layer.transform.position = new Vector3(0, 1.5f, 5f);
        layer.transform.localScale = new Vector3(width / sprite.bounds.size.x, height / sprite.bounds.size.y, 1f);
        var renderer = layer.AddComponent<SpriteRenderer>();
        renderer.sprite = sprite;
        renderer.sortingOrder = order;
        var parallax = layer.AddComponent<ParallaxLayer>();
        parallax.cameraTarget = cameraTarget;
        parallax.depth = depth;
    }

    static Sprite ImportArt(string path)
    {
        var importer = (TextureImporter)AssetImporter.GetAtPath(path);
        importer.textureType = TextureImporterType.Sprite;
        importer.spriteImportMode = SpriteImportMode.Single;
        importer.filterMode = FilterMode.Point;
        importer.textureCompression = TextureImporterCompression.Uncompressed;
        importer.SaveAndReimport();
        return AssetDatabase.LoadAssetAtPath<Sprite>(path);
    }

    static void EnsureFolder(string path)
    {
        if (!AssetDatabase.IsValidFolder(path))
        {
            var parent = System.IO.Path.GetDirectoryName(path).Replace('\\', '/');
            AssetDatabase.CreateFolder(parent, System.IO.Path.GetFileName(path));
        }
    }

    static GameObject MakeRect(string name, Sprite sprite, Color color, Vector2 position, Vector2 scale)
    {
        var go = new GameObject(name);
        go.transform.position = position;
        go.transform.localScale = scale;
        var renderer = go.AddComponent<SpriteRenderer>();
        renderer.sprite = sprite;
        renderer.color = color;
        return go;
    }

    static void PlacePlatform(GameObject prefab, Vector2 position, Vector2 scale)
    {
        var go = (GameObject)PrefabUtility.InstantiatePrefab(prefab);
        go.transform.position = position;
        go.transform.localScale = scale;
    }
}
