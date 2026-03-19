using UnityEditor;
public class AutoBuild
{
    [MenuItem("Build/Build WebGL")]
    public static void BuildWebGL()
    {
        // Define the scenes to include in the WebGL build.
        string[] scenes = { "Assets/Scenes/MainScene.unity" };

        // Define the build output path.
        string buildPath = "Builds/WebGL";

        // Set up build options for WebGL.
        BuildPlayerOptions buildPlayerOptions = new BuildPlayerOptions 
        {
            scenes = scenes,
            locationPathName = buildPath,
            target = BuildTarget.WebGL,
            options = BuildOptions.None
        };

        // Build the player.
        BuildPipeline.BuildPlayer(buildPlayerOptions);
    }
}